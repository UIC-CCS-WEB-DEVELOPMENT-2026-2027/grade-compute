// "<Term> Grade History" section on Subject Detail, under Current Term
// Records. Follows the selected term. Shows the sandbox plan for the
// remaining tasks (on at first, can be turned off) and links to the
// sandbox. Clicking a point scrolls to that task.
import { useState } from "react";
import { Link } from "react-router-dom";
import { buttonVariants } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";
import { focusTaskRow } from "@/lib/dom/focusTask";
import { canPlan, showsExpected } from "@/lib/gradeStatus";
import { getEntryAccuracy, getGradeHistory, getPlanPoints, isSpotOn } from "@/lib/history";
import { getRuleSettings } from "@/lib/ruleSettings";
import { getTermTarget } from "@/lib/targets";
import { getClassTerms, getTermLabel } from "@/lib/terms";
import { HistoryCard } from "./HistoryCard";
import { HistoryChart } from "@/components/history-chart/HistoryChart";
import { formatGrade } from "@/lib/format";

// enrolment: the subject's record from the API (Subject Detail passes it, so
// the chart redraws as soon as a score is saved).
export function SubjectGradeHistory({ enrolment, termKey }) {
    const [showPlan, setShowPlan] = useState(true);

    const record = enrolment;
    const rule = enrolment?.rule;
    const termLabel = getTermLabel(termKey, getClassTerms(enrolment?.class?.gradingPeriods));
    if (!record || !rule) return null;

    // Once the final grades are released, the chart is the official scores'
    // alone; the plan is only for a subject that can still be planned (F27).
    const officialOnly = !showsExpected(record);
    const hasSandbox = canPlan(record);
    const points = getGradeHistory(record, rule, termKey, { officialOnly });
    const target = officialOnly ? null : getTermTarget(record, termKey);
    const { plan, points: planPoints } = hasSandbox
        ? getPlanPoints(record, rule, termKey, target, points.length)
        : { plan: null, points: [] };
    const accuracy = getEntryAccuracy(points);
    const sandboxLink = `/student/subject/${enrolment.id}/sandbox?term=${termKey}`;

    return (
        <HistoryCard
            titleId="subject-history-title"
            title={`${termLabel} Grade History`}
            description={
                officialOnly ? (
                    <>
                        Your {termLabel} grade after each official score. Click a point to jump to
                        its task.
                    </>
                ) : (
                    <>
                        Your {termLabel} grade after each scored task. Official scores replace your
                        own entries. Click a point to jump to its task.
                    </>
                )
            }
            contentClassName="flex flex-col gap-3.5"
            actions={
                <div className="flex flex-wrap items-center gap-2">
                    {planPoints.length > 0 && (
                        <Toggle
                            variant="outline"
                            pressed={showPlan}
                            onPressedChange={setShowPlan}
                            className="rounded-full bg-card px-3.5 text-primary aria-pressed:border-primary aria-pressed:bg-secondary aria-pressed:text-primary"
                        >
                            {showPlan ? "Hide plan" : "Show plan"}
                        </Toggle>
                    )}
                    {hasSandbox && (
                        <Link
                            className={cn(
                                buttonVariants({ variant: "outline", size: "sm" }),
                                "rounded-full border-primary bg-secondary px-3.5 text-primary no-underline hover:bg-primary hover:text-primary-foreground",
                            )}
                            to={sandboxLink}
                        >
                            Plan in sandbox
                        </Link>
                    )}
                </div>
            }
        >
            <HistoryChart
                points={points}
                planPoints={planPoints}
                showPlan={showPlan}
                target={target}
                targetLabel="Target"
                termLabel={termLabel}
                onSelect={(point) => focusTaskRow(point.taskId)}
                passingGrade={getRuleSettings(rule).passingGrade}
                officialOnly={officialOnly}
            />

            {showPlan && planPoints.length > 0 && (
                <p className="m-0 type-small text-muted-foreground *:text-foreground">
                    {plan.status === "required" && (
                        <>
                            Plan: score <strong>{formatGrade(plan.required)}</strong> on each
                            remaining task to end at your target.{" "}
                        </>
                    )}
                    {plan.status === "impossible" && (
                        <>
                            Plan: even 100% on every remaining task ends at{" "}
                            <strong>{formatGrade(plan.best)}</strong>.{" "}
                        </>
                    )}
                    {plan.status === "reached" && (
                        <>
                            You&apos;re already above target. The plan assumes you keep scoring
                            around your current grade.{" "}
                        </>
                    )}
                    Remaining tasks come from your sandbox settings; their order is a guess, so the
                    end point is what matters.
                </p>
            )}

            {accuracy && (
                <p className="m-0 type-small text-muted-foreground *:text-foreground">
                    Your own entries were{" "}
                    <strong>
                        {isSpotOn(accuracy.averageGap)
                            ? "spot on"
                            : `${Math.abs(accuracy.averageGap).toFixed(1)} points ${accuracy.averageGap < 0 ? "higher" : "lower"}`}
                    </strong>
                    {isSpotOn(accuracy.averageGap) ? " compared with" : " than"} the official scores
                    that replaced them ({accuracy.count} task
                    {accuracy.count === 1 ? "" : "s"}).
                </p>
            )}
        </HistoryCard>
    );
}
