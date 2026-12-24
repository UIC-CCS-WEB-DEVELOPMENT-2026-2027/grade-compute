// One change a professor made to an official score, as a list item: the task,
// the old and new score, who made it, when, and the reason if one was given.
// Used by "Official score changes" and the grade review.
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { formatWhen } from "@/lib/format";

function formatScore(score) {
    return score === null || score === undefined ? "no score" : String(score);
}

// change: one from GET /api/enrolments/{id}/score-changes.
export function ScoreChangeItem({ change }) {
    const teacher = useTeacherWord();
    const from = formatScore(change.oldScore);
    const to = formatScore(change.newScore);
    return (
        <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-border bg-muted p-4">
            <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                    <span className="type-body font-semibold wrap-anywhere text-foreground">
                        {change.taskTitle}
                    </span>
                    <span className="sr-only">
                        Changed from {from} to {to}
                    </span>
                    <span
                        aria-hidden="true"
                        className="rounded-md bg-card px-2 py-0.5 type-body whitespace-nowrap text-foreground tabular-nums"
                    >
                        <span className="text-muted-foreground line-through">{from}</span>
                        {" → "}
                        <span className="font-semibold text-official">{to}</span>
                    </span>
                </div>
                {change.reason && (
                    <p className="m-0 type-small wrap-anywhere text-muted-foreground">
                        <span className="font-semibold text-foreground">Reason:</span>{" "}
                        {change.reason}
                    </p>
                )}
            </div>
            <span className="type-small text-muted-foreground">
                {change.changedBy ?? `Your ${teacher}`}
                {change.changedAt && <> · {formatWhen(change.changedAt)}</>}
            </span>
        </li>
    );
}
