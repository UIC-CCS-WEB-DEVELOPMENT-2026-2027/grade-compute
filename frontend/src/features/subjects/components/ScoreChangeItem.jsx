// One change a professor made to an official score, as a list item: the task,
// the old and new score, who made it, when, and the reason if one was given.
// Used by "Official score changes" and the grade review.
import { formatWhen } from "@/lib/format";

function formatScore(score) {
    return score === null || score === undefined ? "no score" : String(score);
}

// change: one from GET /api/enrolments/{id}/score-changes.
export function ScoreChangeItem({ change }) {
    const from = formatScore(change.oldScore);
    const to = formatScore(change.newScore);
    return (
        <li className="flex flex-col gap-1 rounded-lg border border-border bg-card p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="type-body font-semibold text-foreground">{change.taskTitle}</span>
                <span className="type-body text-foreground tabular-nums">
                    <span className="sr-only">
                        Changed from {from} to {to}
                    </span>
                    <span aria-hidden="true">
                        <span className="text-muted-foreground line-through">{from}</span>
                        {" → "}
                        <span className="font-semibold text-official">{to}</span>
                    </span>
                </span>
            </div>
            <span className="type-small text-muted-foreground">
                {change.changedBy ?? "Your professor"}
                {change.changedAt && <> · {formatWhen(change.changedAt)}</>}
            </span>
            {change.reason && (
                <p className="m-0 type-small text-muted-foreground">
                    <span className="font-semibold text-foreground">Reason:</span> {change.reason}
                </p>
            )}
        </li>
    );
}
