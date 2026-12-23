// One subject's term grade after each scored task (solid line), with:
// - the target and the passing grade (the rule's, 75% by default) as
//   reference lines,
// - a faded dot where an official score replaced your own entry,
// - a "Target reached" marker on the latest task when it is at or above the
//   target (on the plan's last task when only the plan gets there),
// - optionally the sandbox plan for the remaining tasks (dotted line).
// Used on Subject Detail (SubjectGradeHistory) and in the sandbox.
// Data comes from lib/history.js.
import { lazy } from "react";
import {
    getChartScale,
    getTargetGap,
    getTargetReachedIndex,
    isOnTarget,
    PASSING_GRADE,
} from "@/lib/history";
import { HistoryChartFrame } from "./HistoryChartFrame";
import { HistoryEmpty } from "./HistoryEmpty";
import { HistoryLegend } from "./HistoryLegend";
import { HistoryTable } from "./HistoryTable";
import { HistoryTooltip } from "./HistoryTooltip";
import { usePointHover } from "@/hooks/usePointHover";
import { formatGrade } from "@/lib/format";

// The plot holds Recharts, so it loads on its own, after the page's text
// (T-JM-50). lazy() needs a default export.
const HistoryChartPlot = lazy(() =>
    import("./HistoryChartPlot").then((m) => ({ default: m.HistoryChartPlot })),
);

// The legend marks, drawn like the lines and dots on the chart.
const LEGEND_MARKS = {
    official: "size-2.5 rounded-full bg-foreground",
    self: "size-2.5 rounded-full border-2 border-self-reported bg-card",
    ghost: "size-2.5 rounded-full border-2 border-dashed border-self-reported bg-card opacity-60",
    plan: "w-4.5 border-0 border-t-2 border-dashed border-muted-foreground",
    target: "w-4.5 border-0 border-t-2 border-dashed border-foreground",
    passing: "w-4.5 border-0 border-t-2 border-dotted border-destructive",
};

// points: real history (getGradeHistory). planPoints: getPlanPoints().points.
// showPlan: draw planPoints. emphasizePlan: thicker plan line (sandbox).
// target / targetLabel: the dashed target line. termLabel: e.g. "Prelim".
// onSelect(point): called when a real point is clicked (go to that task).
// heightClass: the plot height as a Tailwind class.
// officialOnly: the points are official scores alone (a released subject, F27).
export function HistoryChart({
    points,
    planPoints = [],
    showPlan = false,
    emphasizePlan = false,
    target,
    targetLabel = "Target",
    termLabel,
    onSelect,
    heightClass = "h-75",
    passingGrade = PASSING_GRADE,
    officialOnly = false,
}) {
    const { plotRef, store, show, hide } = usePointHover();
    // What each dot needs to open and close the tooltip.
    const hover = { show, hide };
    const plan = showPlan ? planPoints : [];
    if (points.length === 0 && plan.length === 0) {
        return (
            <HistoryEmpty className="rounded-xl border border-dashed border-border">
                {officialOnly
                    ? `No official scores for ${termLabel}.`
                    : `No scored tasks for ${termLabel} yet. Add a score in Current Term Records and it will appear here.`}
            </HistoryEmpty>
        );
    }

    // One row per step. The last real step also starts the plan line, so
    // the dotted line continues from where the solid one ends.
    const rows = points.map((point) => ({ ...point }));
    if (plan.length && rows.length) rows[rows.length - 1].planGrade = rows[rows.length - 1].grade;
    plan.forEach((point) => rows.push({ ...point, isPlan: true }));

    const reachedIndex = getTargetReachedIndex(points, target);
    const reachedStep = reachedIndex >= 0 ? points[reachedIndex].step : null;
    const planReachedIndex =
        reachedStep === null ? getTargetReachedIndex(plan, target, "planGrade") : -1;
    const planReachedStep = planReachedIndex >= 0 ? plan[planReachedIndex].step : null;

    const scale = getChartScale(
        [
            ...points.flatMap((point) => [point.grade, point.ghostGrade]),
            ...plan.map((point) => point.planGrade),
            target,
            passingGrade,
        ],
        rows.length,
    );
    const latest = points.length ? points[points.length - 1].grade : null;
    const gap = getTargetGap(latest, target);
    const hasGhosts = points.some(
        (point) => point.ghostGrade !== null && point.ghostGrade !== undefined,
    );

    const legendItems = [
        ["official", "Official score"],
        !officialOnly && ["self", "Your score"],
        hasGhosts && ["ghost", "Your entry before the official score"],
        plan.length > 0 && ["plan", "Plan for remaining tasks"],
        target !== null && ["target", `${targetLabel} ${formatGrade(target)}`],
        ["passing", `Passing ${passingGrade}%`],
    ]
        .filter(Boolean)
        .map(([mark, text]) => ({ mark: LEGEND_MARKS[mark], text }));
    const legend = <HistoryLegend items={legendItems} />;

    const table = (
        <HistoryTable
            caption={`${termLabel} grade after each task`}
            points={points}
            planPoints={plan}
            actionLabel="Go to task"
            onSelect={onSelect}
            canSelect={(point) => Boolean(point.taskId)}
            showReplacedEntry
        />
    );

    return (
        <div className="flex flex-col gap-3">
            {latest !== null && (
                <p className="m-0 rounded-lg border border-border bg-muted px-3 py-2.5 type-small text-muted-foreground">
                    <strong className="type-section-title text-primary tabular-nums">
                        {formatGrade(latest)}
                    </strong>{" "}
                    after {points.length} task
                    {points.length === 1 ? "" : "s"}
                    {target !== null && (
                        <>
                            {" · "}
                            {targetLabel.toLowerCase()} {formatGrade(target)}
                            {" · "}
                            <span className={gap >= 0 ? "text-success" : "text-destructive"}>
                                {isOnTarget(gap)
                                    ? "on target"
                                    : gap > 0
                                      ? `${gap.toFixed(2)} points above`
                                      : `${Math.abs(gap).toFixed(2)} points below`}
                            </span>
                        </>
                    )}
                </p>
            )}

            <HistoryChartFrame
                plot={
                    <HistoryChartPlot
                        rows={rows}
                        scale={scale}
                        heightClass={heightClass}
                        target={target}
                        hasPlan={plan.length > 0}
                        hasGhosts={hasGhosts}
                        emphasizePlan={emphasizePlan}
                        reachedStep={reachedStep}
                        planReachedStep={planReachedStep}
                        onSelect={onSelect}
                        hover={hover}
                        passingGrade={passingGrade}
                    />
                }
                plotRef={plotRef}
                ariaLabel={`${termLabel} grade after each task${latest !== null ? `, latest ${formatGrade(latest)}` : ""}${target !== null ? `, ${targetLabel.toLowerCase()} ${formatGrade(target)}` : ""}${plan.length ? `, with a plan for ${plan.length} remaining tasks ending at ${formatGrade(plan[plan.length - 1].planGrade)}` : ""}. The same data is in the table below.`}
                overlay={<HistoryTooltip store={store} />}
                legend={legend}
                table={table}
                heightClass={heightClass}
            />
        </div>
    );
}
