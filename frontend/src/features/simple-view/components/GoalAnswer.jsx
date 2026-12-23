// My Goal's third step (F29): what the goal needs, in one sentence, with each
// open task's own number.
import { Link } from "react-router-dom";
import { BookOpenIcon, RotateCcwIcon, TargetIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getGoalText, getGuessedText } from "../lib/simpleText";

// eyebrow: "Ethics · My goal 85%". answer: getGoalAnswer's. isOwnSubject: no
// teacher's class. saveError: why the goal wasn't saved, or null. onRetry():
// saves it again. isSaving. onAnother(): back to the question. subject:
// { name, to }.
export function GoalAnswer({
    eyebrow,
    answer,
    isOwnSubject,
    saveError,
    isSaving,
    onRetry,
    onAnother,
    subject,
}) {
    const { title, note } = getGoalText(answer);
    const guessed = getGuessedText(answer.guessed, { isOwnSubject });
    return (
        <>
            <section className="flex flex-col items-center gap-4 rounded-xl border border-highlight-strong bg-highlight-soft px-5 py-8 text-center">
                <p className="m-0 type-small font-semibold wrap-anywhere text-highlight-text">
                    {eyebrow}
                </p>
                <h1 className="m-0 max-w-prose type-page-title text-balance text-foreground">
                    {title}
                </h1>
                {note && <p className="m-0 max-w-prose type-body text-foreground">{note}</p>}
                {guessed && <p className="m-0 max-w-prose type-body text-foreground">{guessed}</p>}
                <p role="status" className="m-0 type-small text-muted-foreground">
                    {isSaving ? "Saving your goal…" : saveError ? "" : "Your goal is saved."}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                    <Button onClick={onAnother}>
                        <TargetIcon data-icon="inline-start" aria-hidden="true" />
                        Try another goal
                    </Button>
                    <Link
                        to={subject.to}
                        className={cn(
                            buttonVariants({ variant: "outline" }),
                            "h-auto min-h-control max-w-full shrink py-2 whitespace-normal no-underline",
                        )}
                    >
                        <BookOpenIcon data-icon="inline-start" aria-hidden="true" />
                        Open {subject.name}
                    </Link>
                </div>
            </section>
            {saveError && (
                <Alert variant="destructive" className="p-4">
                    <AlertDescription className="flex flex-wrap items-center gap-3">
                        <span>
                            <strong className="font-semibold">Your goal wasn&apos;t saved.</strong>{" "}
                            {saveError}
                        </span>
                        <Button
                            variant="outline"
                            onClick={onRetry}
                            disabled={isSaving}
                            className="text-foreground"
                        >
                            <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                            Try again
                        </Button>
                    </AlertDescription>
                </Alert>
            )}
            {answer.tasks.length > 0 && (
                <section aria-labelledby="goal-tasks" className="flex flex-col gap-4">
                    <h2 id="goal-tasks" className="m-0 type-section-title text-foreground">
                        My next tasks
                    </h2>
                    <ul className="m-0 flex list-none flex-col gap-3 p-0">
                        {answer.tasks.map(({ taskId, title: task, needed, maxScore }) => (
                            <li
                                key={taskId}
                                className="rounded-xl border border-border bg-card p-5 type-body wrap-anywhere text-foreground shadow-card"
                            >
                                {task}: {needed} out of {maxScore}.
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </>
    );
}
