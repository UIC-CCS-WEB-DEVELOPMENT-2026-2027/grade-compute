// One task in Simple view's My scores (F29): a teacher's score with a lock, or
// a box for the student's own with "Save my score". Typing and leaving the box,
// Enter and the button all save through the box, so a score is sent once.
import { useId, useRef, useState } from "react";
import { CheckIcon, CircleCheckIcon, LockIcon, RotateCwIcon } from "lucide-react";
import { DraftInput } from "@/components/DraftInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { hasOfficialScore, hasOwnScore } from "@/features/term-records/lib/taskText";
import { describeAboveMaximum, isAboveMaximum } from "@/lib/scores";

// What a task without a teacher's score says under its name.
function getNote(task, { canEdit, isReleased, termLabel, zeroEmpty }) {
    if (isReleased) {
        if (task.isCustomTask) return `This doesn't change your ${termLabel ?? "final"} grade.`;
        return zeroEmpty
            ? "Your teacher has no score for this, so it counts as zero."
            : "Your teacher has no score for this, so it isn't counted.";
    }
    if (canEdit) return `Type your score out of ${task.maxScore}.`;
    return isAboveMaximum(task)
        ? "Your score is above the new maximum, so it isn't counted."
        : "No teacher's score.";
}

// name: the task's. canEdit: whether the student can still type a score.
// isReleased and zeroEmpty: how a missing teacher's score counts. termLabel:
// the term's name, or null with one period.
// error: what is wrong with this task's score, if anything. acceptTyping(text):
// false for a text that can't be saved. onSave(text): resolves to true once saved.
// whenSaved(): resolves to true if the score in the box is saved. onRetry: for a
// score that couldn't reach the API. children: Ask my teacher.
export function SimpleScoreRow({
    task,
    name,
    canEdit,
    isReleased,
    termLabel,
    zeroEmpty,
    error,
    acceptTyping,
    onSave,
    whenSaved,
    onRetry,
    children,
}) {
    const errorId = useId();
    const boxRef = useRef(null);
    // The save on its way, if any: only the latest one's answer counts.
    const saving = useRef(null);
    // "typing" (nothing to say), "saving" or "saved".
    const [status, setStatus] = useState("typing");
    const isLocked = hasOfficialScore(task);
    const hasBox = canEdit && !isLocked;
    // Says why the student's score stopped counting (T-JM-165), unless
    // something else is wrong with what they typed.
    const isAbove = hasBox && !error && isAboveMaximum(task);

    async function save(send) {
        const current = {};
        saving.current = current;
        setStatus("saving");
        const ok = await send();
        if (saving.current !== current) return;
        saving.current = null;
        setStatus(ok ? "saved" : "typing");
    }

    function handleButton() {
        // Safari doesn't move the focus to a pressed button. Leaving the box
        // saves what was typed.
        const box = boxRef.current?.querySelector("input");
        if (document.activeElement === box) box.blur();
        if (saving.current) return;
        if (onRetry) save(onRetry);
        else if (error || isAbove || !hasOwnScore(task)) box?.focus();
        else save(whenSaved);
    }

    return (
        <li
            data-task-id={task.id}
            className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-card task-highlighted:animate-record-highlight motion-reduce:task-highlighted:animate-none motion-reduce:task-highlighted:bg-highlight-soft"
        >
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 flex-1 basis-56 flex-col items-start gap-1.5">
                    <h4 className="m-0 type-card-title wrap-anywhere text-foreground">{name}</h4>
                    {task.isCustomTask && (
                        <Badge variant="outline" className="h-auto">
                            My own task
                        </Badge>
                    )}
                    {isLocked ? (
                        <p className="m-0 flex items-center gap-2 type-body text-muted-foreground">
                            <LockIcon aria-hidden="true" className="size-4 shrink-0" />
                            From your teacher
                        </p>
                    ) : (
                        <p className="m-0 type-body text-muted-foreground">
                            {getNote(task, { canEdit, isReleased, termLabel, zeroEmpty })}
                        </p>
                    )}
                </div>
                {!hasBox && (
                    <strong className="type-section-title whitespace-nowrap text-foreground tabular-nums">
                        {isLocked
                            ? `${task.officialScore} / ${task.maxScore}`
                            : hasOwnScore(task)
                              ? `${task.studentReportedScore} / ${task.maxScore}`
                              : "No score"}
                    </strong>
                )}
                {hasBox && (
                    <div className="flex flex-wrap items-center gap-3" ref={boxRef}>
                        <InputGroup className="w-28 border-self-reported bg-card has-aria-invalid:bg-warning-soft sm:w-36">
                            <DraftInput
                                type="text"
                                inputMode="numeric"
                                aria-label={`My score for ${name}, out of ${task.maxScore}`}
                                aria-invalid={Boolean(error) || isAbove}
                                aria-describedby={error || isAbove ? errorId : undefined}
                                value={task.studentReportedScore}
                                acceptTyping={(text) => {
                                    setStatus("typing");
                                    return acceptTyping(text);
                                }}
                                onCommit={(text) => save(() => onSave(text))}
                                className="text-center text-primary tabular-nums"
                            />
                            <InputGroupAddon
                                align="inline-end"
                                className="text-muted-foreground tabular-nums"
                            >
                                / {task.maxScore}
                            </InputGroupAddon>
                        </InputGroup>
                        <Button
                            type="button"
                            aria-label={`Save my score for ${name}`}
                            onClick={handleButton}
                        >
                            {status === "saving" ? (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            ) : (
                                <CheckIcon data-icon="inline-start" aria-hidden="true" />
                            )}
                            {status === "saving" ? "Saving…" : "Save my score"}
                        </Button>
                    </div>
                )}
            </div>
            {isAbove && (
                <p id={errorId} className="m-0 type-body text-foreground">
                    {describeAboveMaximum(task)}
                </p>
            )}
            {hasBox && error && (
                <div className="flex flex-wrap items-center gap-3">
                    <p id={errorId} role="alert" className="m-0 type-body text-destructive">
                        {error}
                    </p>
                    {onRetry && (
                        <Button type="button" variant="outline" onClick={() => save(onRetry)}>
                            <RotateCwIcon data-icon="inline-start" aria-hidden="true" />
                            Try again
                        </Button>
                    )}
                </div>
            )}
            {hasBox && (
                <p
                    role="status"
                    className="m-0 flex items-center gap-2 type-body font-semibold text-success empty:-mt-4"
                >
                    {status === "saved" && (
                        <>
                            <CircleCheckIcon aria-hidden="true" className="size-5 shrink-0" />
                            Score saved!
                        </>
                    )}
                </p>
            )}
            {children}
        </li>
    );
}
