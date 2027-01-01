// A linked student's newest official scores, on their card (spec/roles/parent.md
// §3, T-JM-194). Each opens its subject at its term. Nothing when none is new.
import { Link } from "react-router-dom";
import { formatDate } from "@/lib/format";

// scores: getNewScores' rows.
export function NewScores({ studentId, scores }) {
    if (scores.length === 0) return null;
    return (
        <div className="mt-4 flex flex-col gap-1 border-0 border-t border-solid border-border pt-4">
            <h3 className="m-0 type-card-title text-foreground">New scores</h3>
            <ul className="m-0 flex list-none flex-col p-0">
                {scores.map((score) => (
                    <li key={`${score.enrolmentId}-${score.taskId}`}>
                        <Link
                            to={`/parent/students/${studentId}?${new URLSearchParams({
                                subject: String(score.enrolmentId),
                                term: score.term,
                            })}`}
                            className="-mx-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md px-2 py-2 text-foreground no-underline hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none tap:min-h-11"
                        >
                            <span className="min-w-0 flex-1 basis-40 type-body wrap-anywhere">
                                {score.code} · {score.title}
                            </span>{" "}
                            <span className="flex flex-wrap items-center gap-x-3">
                                <span className="type-body font-semibold tabular-nums">
                                    {score.score} / {score.maxScore}
                                </span>{" "}
                                <span className="type-small text-muted-foreground">
                                    {formatDate(score.scoredAt)}
                                </span>
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}
