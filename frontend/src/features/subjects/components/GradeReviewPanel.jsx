// "Your grade review" on Subject Detail (F27, T-JM-122, T-JM-210): once the
// professor releases a term, why its official grade differs from the one with
// the student's own scores, which tasks to check, and what changed since the
// release. Only the student sees it. Open while under review, folded once the
// term is final. The maths is in lib/review.js.
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { DisclosureTrigger } from "@/components/DisclosureTrigger";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { useApiData } from "@/hooks/useApiData";
import { formatGrade } from "@/lib/format";
import { calculateOfficialGrade, toTaskList } from "@/lib/grades";
import { getGradeStage, getTermGrade } from "@/lib/gradeStatus";
import { getGradeGap, getReviewItems } from "@/lib/review";
import { getClassTermKeys } from "@/lib/terms";
import { cn } from "@/lib/utils";
import { fetchScoreChanges } from "@/services/enrolments";
import { GapTable } from "./GapTable";
import { ScoreChangeItem } from "@/components/ScoreChangeItem";

// A titled list. title names it for screen readers too.
function ReviewList({ title, children }) {
    const titleId = useId();
    return (
        <div>
            <h3 id={titleId} className="m-0 type-card-title text-foreground">
                {title}
            </h3>
            <ul aria-labelledby={titleId} className="m-0 mt-3 flex list-none flex-col gap-3 p-0">
                {children}
            </ul>
        </div>
    );
}

// One task to check, with a link to its row in Current Term Records.
function ReviewItem({ item, termLabel, official }) {
    const officialText =
        item.kind === "missing"
            ? "No official score"
            : `Official score ${item.officialScore} / ${item.maxScore}`;
    return (
        <li className="flex items-center justify-between gap-4 rounded-lg border border-border bg-muted p-4">
            <div className="flex min-w-0 flex-col gap-1">
                <span className="type-body font-semibold wrap-anywhere text-foreground">
                    {item.title}
                </span>
                <span className="type-small text-foreground tabular-nums">
                    You entered {item.ownScore} / {item.maxScore} · {officialText}
                </span>
                {item.effect !== 0 && (
                    <span className="type-small text-muted-foreground tabular-nums">
                        With your score, your {termLabel ?? "final"} grade would be{" "}
                        {formatGrade(official + item.effect)}.
                    </span>
                )}
            </div>
            <Link
                to={`?term=${item.termKey}&task=${item.taskId}`}
                aria-label={`See ${item.title}`}
                className={cn(buttonVariants({ variant: "outline" }), "shrink-0 no-underline")}
            >
                See
            </Link>
        </li>
    );
}

// What the review has to say about the term's scores.
function ReviewBody({ enrolment, termKey, termLabel, isFinal }) {
    const official = calculateOfficialGrade(enrolment, termKey, enrolment.rule);
    if (official === null) return <p className="m-0 type-body">No official grade yet.</p>;
    const gap = getGradeGap(enrolment, termKey);
    if (!gap) return <p className="m-0 type-body">You entered no scores of your own to compare.</p>;

    const hasDifference = Boolean(gap.differences || gap.missing || gap.ownTasks);
    const items = getReviewItems(enrolment, termKey);
    return (
        <>
            <GapTable
                gap={gap}
                words={termLabel ? { official: `Official ${termLabel} grade` } : undefined}
            />
            {items.length > 0 ? (
                <ReviewList
                    title={
                        isFinal
                            ? "Where the official scores differ from yours"
                            : "Check these before your grade is final"
                    }
                >
                    {items.map((item) => (
                        <ReviewItem
                            key={item.taskId}
                            item={item}
                            termLabel={termLabel}
                            official={gap.official}
                        />
                    ))}
                </ReviewList>
            ) : (
                <p className="m-0 type-body">
                    {hasDifference
                        ? "Every official score matches yours. Nothing to check."
                        : "Your official grade matches your own scores. Nothing to check."}
                </p>
            )}
        </>
    );
}

// The term's official scores changed after its release. "Official score
// changes" below shows the loading and couldn't-load states of the same read.
function ChangesSinceRelease({ enrolment, termKey }) {
    const { data } = useApiData(["score-changes", enrolment.id], (signal) =>
        fetchScoreChanges(enrolment.id, { signal }),
    );
    const releasedAt = Date.parse(getTermGrade(enrolment, termKey).releasedAt);
    // With one period every task is the term's, also one deleted since.
    const hasOtherTerms = getClassTermKeys(enrolment.class.gradingPeriods).length > 1;
    const taskIds = new Set(
        Object.values(enrolment.grades?.[termKey] ?? {})
            .flatMap(toTaskList)
            .map((task) => task.id),
    );
    const changes = (data ?? []).filter(
        (change) =>
            Date.parse(change.changedAt) > releasedAt &&
            (!hasOtherTerms || taskIds.has(change.taskId)),
    );
    if (changes.length === 0) return null;
    return (
        <ReviewList title={`Changed since release (${changes.length})`}>
            {changes.map((change) => (
                <ScoreChangeItem key={change.id} change={change} />
            ))}
        </ReviewList>
    );
}

// enrolment: the subject. termKey: the term. termLabel: its name, or null with
// one period. Nothing shows while the term's scores are being entered.
export function GradeReviewPanel({ enrolment, termKey, termLabel }) {
    const [isOpen, setIsOpen] = useState(false);
    const titleId = useId();
    const stage = getGradeStage(enrolment, termKey);
    if (stage === "entering") return null;

    const isFinal = stage === "final";
    const body = (
        <CardContent className="flex flex-col gap-6">
            <ReviewBody
                enrolment={enrolment}
                termKey={termKey}
                termLabel={termLabel}
                isFinal={isFinal}
            />
            <ChangesSinceRelease enrolment={enrolment} termKey={termKey} />
        </CardContent>
    );
    if (isFinal) {
        return (
            <Card role="region" aria-labelledby={titleId} className="mt-6">
                <Collapsible open={isOpen} onOpenChange={setIsOpen}>
                    <CardHeader>
                        <h2 id={titleId} className="m-0">
                            <DisclosureTrigger className="-ml-2">
                                Your grade review
                            </DisclosureTrigger>
                        </h2>
                    </CardHeader>
                    <CollapsibleContent className="pt-4">{body}</CollapsibleContent>
                </Collapsible>
            </Card>
        );
    }
    return (
        <Card role="region" aria-labelledby={titleId} className="mt-6">
            <CardHeader>
                <h2 id={titleId} className="m-0 type-section-title text-foreground">
                    Your grade review
                </h2>
                <p className="m-0 mt-1.5 type-small text-muted-foreground">
                    Your own scores beside your professor&apos;s. Only you can see this.
                </p>
            </CardHeader>
            {body}
        </Card>
    );
}
