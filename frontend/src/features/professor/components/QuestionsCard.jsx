// The students' questions about their scores, on the Final grades tab
// (spec/roles/professor.md §16, T-JM-123): those not acknowledged first, each
// with what the student sent. Acknowledging says the professor has read it;
// a reply answers it. Once the grades are finalized they can only be read, and
// so can those of a student who left the class (T-JM-161).
import { useEffect, useId, useRef, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ScoreQuestionText } from "@/components/ScoreQuestionText";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useApiAction } from "@/hooks/useApiAction";
import { formatWhen } from "@/lib/format";
import { PROFESSOR_STATUS, countQuestions, countUnacknowledged } from "@/lib/questions";
import { TERM_LABELS, getClassTerms } from "@/lib/terms";
import { acknowledgeQuestion, replyToQuestion } from "@/services/questions";

const MAX_REPLY = 1000;

// question: from the API. onChange(question): it was acknowledged or answered,
// here or already from another tab, as the API returned it. task: the class's,
// for its name and maximum. where:
// "Prelim · Quiz 1". hasLeft: the student is no longer in the class.
function QuestionItem({ question, onChange, task, where, hasLeft }) {
    const id = useId();
    const itemRef = useRef(null);
    const answeredHere = useRef(false);
    const [isReplying, setIsReplying] = useState(false);
    const [reply, setReply] = useState("");
    const [missing, setMissing] = useState(false);
    const acknowledge = useApiAction(() => acknowledgeQuestion(question.id));
    const send = useApiAction((text) => replyToQuestion(question.id, text));
    const pending = acknowledge.pending || send.pending;
    const replyError = missing ? "Write a reply." : send.error?.fieldErrors.reply;
    const otherError =
        acknowledge.error?.message ??
        (send.error && !send.error.fieldErrors.reply
            ? ((send.error.current && send.error.apiMessage) ?? send.error.message)
            : null);

    // The button that was pressed is gone and the question may have moved in
    // the list, so the question itself takes the focus.
    useEffect(() => {
        if (answeredHere.current) itemRef.current?.focus();
        answeredHere.current = false;
    }, [question.status]);

    async function handleAcknowledge() {
        answeredHere.current = true;
        const { ok, data } = await acknowledge.run();
        if (ok) onChange(data);
        else answeredHere.current = false;
    }

    async function handleReply(event) {
        event.preventDefault();
        const text = reply.trim();
        setMissing(!text);
        if (!text) {
            event.currentTarget.elements.namedItem("reply").focus();
            return;
        }
        answeredHere.current = true;
        const { ok, data, error } = await send.run(text);
        // Already answered from another tab: that reply shows, with the message.
        const answered = ok ? data : error?.current;
        if (answered) {
            onChange(answered);
            setIsReplying(false);
        } else answeredHere.current = false;
    }

    return (
        <li
            ref={itemRef}
            tabIndex={-1}
            aria-label={`${question.studentName}, ${where}`}
            className="flex flex-col gap-3 rounded-lg border border-border bg-muted p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
            <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3 className="m-0 type-body font-semibold wrap-anywhere text-foreground">
                        {question.studentName}
                    </h3>
                    <Badge variant={question.status === "sent" && !hasLeft ? "default" : "outline"}>
                        {PROFESSOR_STATUS[question.status]}
                    </Badge>
                    {hasLeft && <Badge variant="secondary">No longer in this class</Badge>}
                </div>
                <p className="m-0 type-small wrap-anywhere text-muted-foreground">
                    {where} · {formatWhen(question.createdAt)}
                </p>
            </div>
            <ScoreQuestionText
                question={question}
                maxScore={task?.maxScore}
                scoreLabel="The student's own score"
                replyLabel="Your reply"
            />
            {isReplying && !hasLeft && (
                <form className="flex flex-col gap-3" onSubmit={handleReply} noValidate>
                    <Field data-invalid={Boolean(replyError)}>
                        <FieldLabel htmlFor={`${id}-reply`}>
                            Reply to {question.studentName}
                        </FieldLabel>
                        <Textarea
                            id={`${id}-reply`}
                            name="reply"
                            autoFocus
                            maxLength={MAX_REPLY}
                            value={reply}
                            aria-invalid={Boolean(replyError)}
                            aria-describedby={replyError ? `${id}-error ${id}-help` : `${id}-help`}
                            onChange={(event) => {
                                setReply(event.target.value);
                                setMissing(false);
                                send.clearError();
                            }}
                        />
                        <FieldDescription id={`${id}-help`}>
                            Only this student sees it. Up to {MAX_REPLY} characters. To change the
                            score, use the class record.
                        </FieldDescription>
                        {replyError && <FieldError id={`${id}-error`}>{replyError}</FieldError>}
                    </Field>
                    <div className="flex flex-wrap gap-2">
                        <Button type="submit" disabled={pending}>
                            {send.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {send.pending ? "Sending…" : "Send reply"}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={pending}
                            onClick={() => {
                                setIsReplying(false);
                                setMissing(false);
                                send.clearError();
                                itemRef.current?.focus();
                            }}
                        >
                            Cancel
                        </Button>
                    </div>
                </form>
            )}
            {!hasLeft && !isReplying && ["sent", "seen"].includes(question.status) && (
                <div className="flex flex-wrap gap-2">
                    {question.status === "sent" && (
                        <Button type="button" disabled={pending} onClick={handleAcknowledge}>
                            {acknowledge.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {acknowledge.pending ? "Acknowledging…" : "Acknowledge"}
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="outline"
                        disabled={pending}
                        onClick={() => {
                            acknowledge.clearError();
                            setIsReplying(true);
                        }}
                    >
                        Reply
                    </Button>
                </div>
            )}
            <ServerStartingNotice
                show={acknowledge.isSlow || send.isSlow}
                className="m-0 empty:-mt-3"
            />
            {otherError && (
                <p role="alert" className="m-0 type-small text-destructive">
                    {otherError}
                </p>
            )}
        </li>
    );
}

// schoolClass: the class, with its tasks. read: useApiData's read of its
// questions. formerIds: the enrolments (a Set) of the students who left the
// class. onAnswer(term, before, after): a question's status changed here; term
// is its task's, or undefined once the task is gone.
export function QuestionsCard({ schoolClass, read, formerIds, onAnswer }) {
    const terms = getClassTerms(schoolClass.gradingPeriods);
    const tasks = new Map((schoolClass.tasks ?? []).map((task) => [task.id, task]));
    // A task can be in a term the class doesn't show: then that term's own name.
    const nameTerm = (key) => terms.find((term) => term.key === key)?.label ?? TERM_LABELS[key];
    const questions = read.data;
    const waiting = countUnacknowledged(questions, schoolClass, formerIds);

    // With more than one period, a question holds up only its own term (T-JM-211).
    let holds = `The grades can move on once you've read ${waiting === 1 ? "it" : "them"}.`;
    if (terms.length > 1) {
        holds =
            waiting === 1
                ? "Its term's grades can move on once you've read it."
                : "Each term's grades can move on once you've read its questions.";
    }

    // Shown at once; the list is read again a moment later (spec/api.md §6).
    function showChange(changed) {
        const before = questions.find((question) => question.id === changed.id);
        onAnswer?.(tasks.get(changed.taskId)?.term, before?.status, changed.status);
        read.setData((current) =>
            current.map((question) => (question.id === changed.id ? changed : question)),
        );
    }

    let body;
    if (read.error && !questions) {
        body = <LoadError what="The questions" error={read.error} onRetry={read.reload} />;
    } else if (!questions) {
        body = (
            <div aria-busy="true" className="flex flex-col gap-3">
                <span role="status" className="sr-only">
                    Loading the questions…
                </span>
                <Skeleton className="h-24 w-full" />
            </div>
        );
    } else if (questions.length === 0) {
        body = (
            <EmptyState
                title="No questions"
                description="When a student asks about a score, the question and its evidence show here."
            />
        );
    } else {
        body = (
            <ul aria-label="Questions" className="m-0 flex list-none flex-col gap-4 p-0">
                {questions.map((question) => {
                    const task = tasks.get(question.taskId);
                    return (
                        <QuestionItem
                            key={question.id}
                            question={question}
                            onChange={showChange}
                            task={task}
                            hasLeft={Boolean(formerIds?.has(question.enrolmentId))}
                            where={
                                task
                                    ? `${nameTerm(task.term)} · ${task.title}`
                                    : "A task that changed"
                            }
                        />
                    );
                })}
            </ul>
        );
    }

    return (
        <Card>
            <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                    <h2 className="m-0 type-section-title text-foreground">
                        Questions about scores
                    </h2>
                    <p className="m-0 type-small text-muted-foreground">
                        {waiting > 0
                            ? `${countQuestions(waiting)} to acknowledge. ${holds}`
                            : "What your students asked you to check. Only you and the student see it."}
                    </p>
                </div>
                {body}
            </CardContent>
        </Card>
    );
}
