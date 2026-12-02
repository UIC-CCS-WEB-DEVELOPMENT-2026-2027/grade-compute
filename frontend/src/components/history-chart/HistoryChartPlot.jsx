// One subject's grade-history plot: the solid grade line, faded dots for
// replaced entries, the dotted plan and the dashed target, over HistoryPlot.
// Loaded on its own by HistoryChart (T-JM-50), so it holds every Recharts
// import of the subject chart.
import { Line, ReferenceLine } from "recharts";
import { cn } from "@/lib/utils";
import { resolveColor } from "@/lib/dom/cssColor";
import { HistoryPlot } from "./HistoryPlot";

// A dot grows when hovered (CSS only, so the chart is not redrawn).
const DOT_MARK =
    "origin-center transform-fill transition group-hover/dot:scale-140 motion-reduce:transition-none";

// Keep the "Target reached" label inside the chart: below the point when
// the point is near the top edge, and inward at the first/last step.
function labelY(cy, gap) {
    return cy - gap < 34 ? cy + gap + 10 : cy - gap;
}

function labelAnchor(step, lastStep) {
    if (step <= 1) return "start";
    if (step >= lastStep) return "end";
    return "middle";
}

// Invisible circle over each dot: makes it easy to hover, click or tap, and
// opens the tooltip for that one point only.
function HitArea({ cx, cy, hoverKey, data, hover, onClick }) {
    return (
        <circle
            cx={cx}
            cy={cy}
            r={12}
            fill="transparent"
            onMouseEnter={(event) => hover.show(event, hoverKey, data)}
            onMouseLeave={() => hover.hide(hoverKey)}
            onClick={onClick}
        />
    );
}

// Real scores: filled dot for official, hollow accent dot for your own.
// The latest task gets a ring and a label when it is at the target.
function RealDot({ cx, cy, payload, colors, reachedStep, lastStep, onSelect, hover }) {
    if (
        cx === undefined ||
        cy === undefined ||
        payload?.grade === null ||
        payload?.grade === undefined
    )
        return null;
    const clickable = Boolean(onSelect && payload.taskId);
    const key = `real-${payload.step}`;
    return (
        <g className={cn("group/dot", clickable && "cursor-pointer")}>
            {payload.step === reachedStep && (
                <>
                    <circle
                        cx={cx}
                        cy={cy}
                        r={11}
                        fill="none"
                        stroke={colors.success}
                        strokeWidth={2}
                    />
                    <text
                        x={cx}
                        y={labelY(cy, 16)}
                        textAnchor={labelAnchor(payload.step, lastStep)}
                        fill={colors.success}
                        fontSize={12}
                        fontWeight={700}
                    >
                        Target reached
                    </text>
                </>
            )}
            {payload.isOfficial ? (
                <circle className={DOT_MARK} cx={cx} cy={cy} r={5} fill={colors.official} />
            ) : (
                <circle
                    className={DOT_MARK}
                    cx={cx}
                    cy={cy}
                    r={5}
                    fill={colors.surface}
                    stroke={colors.accent}
                    strokeWidth={2.5}
                />
            )}
            <HitArea
                cx={cx}
                cy={cy}
                hoverKey={key}
                data={{ point: payload, kind: "real" }}
                hover={hover}
                onClick={clickable ? () => onSelect(payload) : undefined}
            />
        </g>
    );
}

// Your own entry that an official score replaced: a faded hollow dot.
function GhostDot({ cx, cy, payload, colors, hover }) {
    if (
        cx === undefined ||
        cy === undefined ||
        payload?.ghostGrade === null ||
        payload?.ghostGrade === undefined
    )
        return null;
    const key = `ghost-${payload.step}`;
    return (
        <g className="group/dot">
            <circle
                className={cn(DOT_MARK, "opacity-55 group-hover/dot:opacity-95")}
                cx={cx}
                cy={cy}
                r={4.5}
                fill={colors.surface}
                stroke={colors.accent}
                strokeWidth={2}
                strokeDasharray="2 2"
            />
            <HitArea
                cx={cx}
                cy={cy}
                hoverKey={key}
                data={{ point: payload, kind: "ghost" }}
                hover={hover}
            />
        </g>
    );
}

// Planned (simulated) tasks: small hollow dots on the dotted line.
function PlanDot({ cx, cy, payload, colors, reachedStep, lastStep, hover }) {
    if (cx === undefined || cy === undefined || !payload?.isPlan) return null;
    const key = `plan-${payload.step}`;
    return (
        <g className="group/dot">
            {payload.step === reachedStep && (
                <text
                    x={cx}
                    y={labelY(cy, 12)}
                    textAnchor={labelAnchor(payload.step, lastStep)}
                    fill={colors.success}
                    fontSize={12}
                    fontWeight={700}
                >
                    Target reached
                </text>
            )}
            <circle
                className={DOT_MARK}
                cx={cx}
                cy={cy}
                r={4}
                fill={colors.surface}
                stroke={colors.plan}
                strokeWidth={2}
            />
            <HitArea
                cx={cx}
                cy={cy}
                hoverKey={key}
                data={{ point: payload, kind: "plan" }}
                hover={hover}
            />
        </g>
    );
}

// rows: one per step (real points, then the plan). scale: getChartScale.
// target: the dashed line, or null. hasPlan / hasGhosts: draw those lines.
// emphasizePlan: thicker, primary-coloured plan line (sandbox).
// reachedStep / planReachedStep: where "Target reached" is drawn.
// onSelect(point): a real point was clicked. hover: from usePointHover.
export function HistoryChartPlot({
    rows,
    scale,
    heightClass,
    target,
    hasPlan,
    hasGhosts,
    emphasizePlan,
    reachedStep,
    planReachedStep,
    onSelect,
    hover,
    passingGrade,
}) {
    const colors = {
        line: resolveColor("var(--primary)"),
        official: resolveColor("var(--foreground)"),
        accent: resolveColor("var(--self-reported)"),
        surface: resolveColor("var(--card)"),
        plan: resolveColor(emphasizePlan ? "var(--primary)" : "var(--muted-foreground)"),
        success: resolveColor("var(--success)"),
        target: resolveColor("var(--foreground)"),
    };

    return (
        <HistoryPlot
            scale={scale}
            heightClass={heightClass}
            marginTop={26}
            passingGrade={passingGrade}
        >
            {target !== null && (
                <ReferenceLine
                    y={target}
                    stroke={colors.target}
                    strokeDasharray="7 5"
                    strokeWidth={1.5}
                />
            )}
            {hasPlan && (
                <Line
                    data={rows}
                    dataKey="planGrade"
                    type="linear"
                    stroke={colors.plan}
                    strokeWidth={emphasizePlan ? 3 : 2}
                    strokeDasharray="6 5"
                    dot={
                        <PlanDot
                            colors={colors}
                            reachedStep={planReachedStep}
                            lastStep={rows.length}
                            hover={hover}
                        />
                    }
                    activeDot={false}
                    isAnimationActive={false}
                    connectNulls={false}
                />
            )}
            {hasGhosts && (
                <Line
                    data={rows}
                    dataKey="ghostGrade"
                    stroke="none"
                    dot={<GhostDot colors={colors} hover={hover} />}
                    activeDot={false}
                    isAnimationActive={false}
                    legendType="none"
                />
            )}
            <Line
                data={rows}
                dataKey="grade"
                type="linear"
                stroke={colors.line}
                strokeWidth={3}
                dot={
                    <RealDot
                        colors={colors}
                        reachedStep={reachedStep}
                        lastStep={rows.length}
                        onSelect={onSelect}
                        hover={hover}
                    />
                }
                activeDot={false}
                isAnimationActive={false}
                connectNulls={false}
            />
        </HistoryPlot>
    );
}
