// "Your grade review" on Subject Detail (F27, T-JM-122): once the professor
// releases the final grades, why the official one differs from the student's
// own scores, which tasks to check, and what changed since the release. Only
// the student sees it. Open while under review, folded once the grades are
// final. The maths is in lib/review.js.
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { DisclosureTrigger } from "@/components/DisclosureTrigger";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableRow,
} from "@/components/ui/table";
import { useApiData } from "@/hooks/useApiData";
import { formatGrade } from "@/lib/format";
import { calculateOfficialFinalGrade } from "@/lib/grades";
import { getGradeStage } from "@/lib/gradeStatus";
import { getGradeGap, getReviewItems } from "@/lib/review";
import { getClassTerms, getTermLabel } from "@/lib/terms";
import { cn } from "@/lib/utils";
import { fetchScoreChanges } from "@/services/enrolments";
import { ScoreChangeItem } from "./ScoreChangeItem";

// The parts of the difference, in the order that leads to the official grade.
const PARTS = [
    { key: "differences", label: "Official score differs from yours" },
    { key: "missing", label: "No official score" },
    { key: "ownTasks", label: "Your own tasks" },
];

// Points with their sign: "+5", "−3.33".
function formatPoints(points) {
    return `${points > 0 ? "+" : "−"}${Math.abs(points)}`;
}

function GapRow({ label, value, isTotal = false }) {
    return (
        <TableRow className="hover:bg-transparent">
            <TableHead
                scope="row"
                className={cn(
                    "h-auto px-0 py-2.5 whitespace-normal",
                    isTotal ? "text-foreground" : "font-normal text-muted-foreground",
                )}
            >
                {label}
            </TableHead>
            <TableCell
                className={cn(
                    "px-0 py-2.5 text-right text-foreground tabular-nums",
                    isTotal && "font-semibold",
                )}
            >
                {value}
            </TableCell>
        </TableRow>
    );
}

// Where the points between the two grades come from.
function GapTable({ gap, parts }) {
    return (
        <Table className="max-w-lg">
            <TableCaption className="sr-only">Where the difference comes from</TableCaption>
            <TableBody>
                <GapRow label="With your own scores" value={formatGrade(gap.own)} isTotal />
                {parts.map(({ key, label }) => (
                    <GapRow key={key} label={label} value={formatPoints(gap[key])} />
                ))}
                <GapRow label="Official final grade" value={formatGrade(gap.official)} isTotal />
            </TableBody>
        </Table>
    );
}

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
                    {termLabel && (
                        <span className="font-normal text-muted-foreground"> · {termLabel}</span>
                    )}
                </span>
                <span className="type-small text-foreground tabular-nums">
                    You entered {item.ownScore} / {item.maxScore} · {officialText}
                </span>
                {item.effect !== 0 && (
                    <span className="type-small text-muted-foreground tabular-nums">
                        With your score, your final grade would be{" "}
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

// What the review has to say about the scores.
function ReviewBody({ enrolment, isFinal }) {
    const official = calculateOfficialFinalGrade(enrolment, enrolment.rule);
    if (official === null) return <p className="m-0 type-body">No official grade yet.</p>;
    const gap = getGradeGap(enrolment);
    if (!gap) return <p className="m-0 type-body">You entered no scores of your own to compare.</p>;

    const parts = PARTS.filter(({ key }) => gap[key] !== 0);
    const items = getReviewItems(enrolment);
    const terms = getClassTerms(enrolment.class.gradingPeriods);
    return (
        <>
            {parts.length > 0 && <GapTable gap={gap} parts={parts} />}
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
                            termLabel={terms.length > 1 ? getTermLabel(item.termKey, terms) : null}
                            official={gap.official}
                        />
                    ))}
                </ReviewList>
            ) : (
                <p className="m-0 type-body">
                    {parts.length > 0
                        ? "Every official score matches yours. Nothing to check."
                        : "Your official grade matches your own scores. Nothing to check."}
                </p>
            )}
        </>
    );
}

// The official scores changed after the release. "Official score changes"
// below shows the loading and couldn't-load states of the same read.
function ChangesSinceRelease({ enrolment }) {
    const { data } = useApiData(["score-changes", enrolment.id], (signal) =>
        fetchScoreChanges(enrolment.id, { signal }),
    );
    const releasedAt = Date.parse(enrolment.class.releasedAt);
    const changes = (data ?? []).filter((change) => Date.parse(change.changedAt) > releasedAt);
    if (changes.length === 0) return null;
    return (
        <ReviewList title={`Changed since release (${changes.length})`}>
            {changes.map((change) => (
                <ScoreChangeItem key={change.id} change={change} />
            ))}
        </ReviewList>
    );
}

// enrolment: the subject. Nothing shows while its scores are being entered.
export function GradeReviewPanel({ enrolment }) {
    const [isOpen, setIsOpen] = useState(false);
    const titleId = useId();
    const stage = getGradeStage(enrolment);
    if (stage === "entering") return null;

    const isFinal = stage === "final";
    const body = (
        <CardContent className="flex flex-col gap-6">
            <ReviewBody enrolment={enrolment} isFinal={isFinal} />
            <ChangesSinceRelease enrolment={enrolment} />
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
