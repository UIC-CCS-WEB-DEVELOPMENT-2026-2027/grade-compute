// The student's own tasks that are already in a term their class doesn't show
// (T-JM-147, spec/roles/professor.md §6), on Subject Detail in both views while
// the subject is open. They count nowhere until the student says where each one
// goes; Save saves every answer together.
import { useEffect, useId, useRef, useState } from "react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { getClosedMessage } from "@/lib/gradeStatus";
import { TERM_LABELS } from "@/lib/terms";
import { cn } from "@/lib/utils";
import { placeHiddenTasks } from "@/services/enrolments";
import { useFocusMissing } from "../hooks/useFocusMissing";
import { getFreeTasks, getHiddenTasks } from "../lib/hiddenTasks";
import {
    CHOOSE_FIRST,
    formatOwnScore,
    getNotCountedNote,
    getOutcomesMessage,
    getPairOptions,
    getStartingOutcomes,
    hasUnanswered,
    isUnanswered,
    toOutcomePayload,
} from "../lib/linkPreview";
import { HiddenTaskQuestion } from "./HiddenTaskQuestion";

// terms: the class's own. onSaved(enrolment): the saved record. onRefused():
// reads the subject again, when it has closed or its tasks changed. className: the
// card's.
export function HiddenTasksCard({ enrolment, terms, onSaved, onRefused, className }) {
    const id = useId();
    const teacher = useTeacherWord();
    const [picked, setPicked] = useState({});
    // Raised each time the student saves with a task still unanswered.
    const [missingRequest, setMissingRequest] = useState(0);
    const [isSaved, setIsSaved] = useState(false);
    const save = useApiAction(placeHiddenTasks);
    const sectionRef = useFocusMissing(missingRequest);
    const savedRef = useRef(null);

    const tasks = getHiddenTasks(enrolment, terms);
    const isOpen = tasks.length > 0 && getClosedMessage(enrolment) === null;
    const showsSaved = isSaved && !isOpen;
    // The card is gone once it's saved, so the keyboard's place moves to the answer.
    useEffect(() => {
        if (showsSaved) savedRef.current?.focus();
    }, [showsSaved]);

    if (showsSaved) {
        return (
            <p
                ref={savedRef}
                role="status"
                tabIndex={-1}
                className={cn("m-0 type-body font-semibold text-foreground", className)}
            >
                Saved.
            </p>
        );
    }
    if (!isOpen) return null;

    const outcomes = { ...getStartingOutcomes({ tasks }, terms), ...picked };
    const free = getFreeTasks(enrolment, terms);
    const isMissing = missingRequest > 0 && hasUnanswered(outcomes);
    const notCounted = getNotCountedNote(tasks, outcomes, teacher);
    const error = isMissing
        ? CHOOSE_FIRST
        : (getOutcomesMessage(save.error) ?? save.error?.message);

    async function handleSave() {
        if (hasUnanswered(outcomes)) {
            setMissingRequest((count) => count + 1);
            return;
        }
        const result = await save.run(enrolment.id, toOutcomePayload(outcomes));
        if (result.ok) {
            setIsSaved(true);
            onSaved(result.data);
            return;
        }
        if (!getOutcomesMessage(result.error) && result.error?.status !== 403) return;
        setPicked({});
        setMissingRequest(0);
        onRefused();
    }

    return (
        <section
            ref={sectionRef}
            aria-labelledby={`${id}-title`}
            className={cn(
                "flex flex-col gap-5 rounded-xl border border-highlight-strong bg-highlight-soft p-5",
                className,
            )}
        >
            <div className="flex flex-col gap-1">
                <h2 id={`${id}-title`} className="m-0 type-card-title text-foreground">
                    This class has one grading period.
                </h2>
                <p className="m-0 max-w-prose type-body text-foreground">
                    These tasks of yours are in terms it doesn&apos;t show, so they don&apos;t
                    count. Where should each one go?
                </p>
            </div>
            {tasks.map((task) => (
                <HiddenTaskQuestion
                    key={task.id}
                    ownTask={task}
                    options={getPairOptions(free, outcomes, task, terms)}
                    outcome={outcomes[task.id]}
                    isMissing={isMissing && isUnanswered(outcomes[task.id])}
                    disabled={save.pending}
                    onChange={(outcome) => {
                        save.clearError();
                        setPicked((current) => ({ ...current, [task.id]: outcome }));
                    }}
                >
                    <strong className="font-semibold">{task.title}</strong> · {formatOwnScore(task)}{" "}
                    ({TERM_LABELS[task.term]})
                </HiddenTaskQuestion>
            ))}
            {notCounted && (
                <p className="m-0 type-small wrap-anywhere text-foreground">{notCounted}</p>
            )}
            {error && (
                <p role="alert" className="m-0 type-small text-destructive">
                    {error}
                </p>
            )}
            <div>
                <Button type="button" disabled={save.pending} onClick={handleSave}>
                    {save.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {save.pending ? "Saving…" : "Save"}
                </Button>
                <ServerStartingNotice show={save.isSlow} className="m-0" />
            </div>
        </section>
    );
}
