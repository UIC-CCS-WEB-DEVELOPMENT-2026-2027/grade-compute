// "Official score changes" on Subject Detail (F7; spec/roles/professor.md §5):
// every change a professor made to one of the student's saved official scores
// in this subject, newest first, with the task, the old and new score, who
// made it, when, and the reason if one was given. Entering a first score
// isn't a change. Read from GET /api/enrolments/{id}/score-changes.
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { useApiData } from "@/hooks/useApiData";
import { fetchScoreChanges } from "@/services/enrolments";

function formatScore(score) {
    return score === null || score === undefined ? "no score" : String(score);
}

function formatWhen(changedAt) {
    return new Date(changedAt).toLocaleString("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "medium",
        timeStyle: "short",
    });
}

function ChangeItem({ change }) {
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

// enrolmentId: the enrolment whose official score changes are listed.
export function ScoreChangeHistory({ enrolmentId }) {
    const read = useApiData(["score-changes", enrolmentId], (signal) =>
        fetchScoreChanges(enrolmentId, { signal }),
    );
    const changes = read.data;

    let body;
    if (read.error && !changes) {
        body = <LoadError what="The score changes" error={read.error} onRetry={read.reload} />;
    } else if (!changes) {
        body = (
            <div aria-busy="true" className="flex flex-col gap-3">
                <span role="status" className="sr-only">
                    Loading the score changes…
                </span>
                <ServerStartingNotice show={read.isSlow} className="m-0" />
                <Skeleton className="h-20 w-full rounded-lg" />
                <Skeleton className="h-20 w-full rounded-lg" />
            </div>
        );
    } else if (changes.length === 0) {
        body = (
            <EmptyState
                title="No score changes"
                description="When your professor changes one of your official scores, the change and its reason show here."
            />
        );
    } else {
        body = (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {changes.map((change) => (
                    <ChangeItem key={change.id} change={change} />
                ))}
            </ul>
        );
    }

    return (
        <Card className="mt-8 gap-6" role="region" aria-labelledby="score-changes-title">
            <CardHeader>
                <h2 id="score-changes-title" className="m-0 type-section-title text-foreground">
                    Official score changes
                </h2>
                <p className="mt-1.5 type-small text-muted-foreground">
                    Every change your professor made to an official score in this subject, newest
                    first.
                </p>
            </CardHeader>
            <CardContent>{body}</CardContent>
        </Card>
    );
}
