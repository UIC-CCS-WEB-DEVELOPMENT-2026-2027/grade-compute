// The Dashboard chart's plot: one line per subject, each with its target as a
// dashed line in the same colour, over HistoryPlot. Loaded on its own by
// AllSubjectsHistory (T-JM-50), so it holds every Recharts import of the chart.
import { Line, ReferenceLine } from "recharts";
import { resolveColor } from "@/lib/dom/cssColor";
import { describeTarget } from "@/lib/history";
import { HistoryPlot } from "@/components/history-chart/HistoryPlot";

// One subject's dot. Hovering it shows a tooltip for this point only;
// clicking opens the task.
function SubjectDot({ cx, cy, payload, course, reached, surface, success, onSelect, hover }) {
    if (
        cx === undefined ||
        cy === undefined ||
        payload?.grade === null ||
        payload?.grade === undefined
    )
        return null;
    const key = `${course.enrolmentId}-${payload.step}`;
    return (
        <g className="cursor-pointer">
            {reached && (
                <circle cx={cx} cy={cy} r={9} fill="none" stroke={success} strokeWidth={2} />
            )}
            {payload.isOfficial ? (
                <circle cx={cx} cy={cy} r={4} fill={course.color} />
            ) : (
                <circle
                    cx={cx}
                    cy={cy}
                    r={4}
                    fill={surface}
                    stroke={course.color}
                    strokeWidth={2}
                />
            )}
            <circle
                cx={cx}
                cy={cy}
                r={11}
                fill="transparent"
                onMouseEnter={(event) =>
                    hover.show(event, key, {
                        point: payload,
                        kind: "real",
                        seriesName: `${course.subjectCode} · ${describeTarget(course)}`,
                        color: course.color,
                    })
                }
                onMouseLeave={() => hover.hide(key)}
                onClick={() => onSelect(payload)}
            />
        </g>
    );
}

// plotted: the subjects drawn (each with points, color, target, reachedIndex).
// scale: getChartScale. heightClass: the plot height as a Tailwind class.
// onSelect(course, point): a point was clicked.
// hover: from usePointHover.
export function AllSubjectsPlot({ plotted, scale, heightClass, onSelect, hover }) {
    const colors = {
        surface: resolveColor("var(--card)"),
        success: resolveColor("var(--success)"),
    };

    return (
        <HistoryPlot scale={scale} heightClass={heightClass}>
            {plotted
                .filter((course) => course.target !== null)
                .map((course) => (
                    <ReferenceLine
                        key={`target-${course.enrolmentId}`}
                        y={course.target}
                        stroke={course.color}
                        strokeDasharray="7 5"
                        strokeWidth={1.5}
                    />
                ))}
            {plotted.map((course) => {
                const reachedStep =
                    course.reachedIndex >= 0 ? course.points[course.reachedIndex].step : null;
                const dotProps = {
                    course,
                    surface: colors.surface,
                    success: colors.success,
                    onSelect: (point) => onSelect(course, point),
                    hover,
                };
                return (
                    <Line
                        key={course.enrolmentId}
                        data={course.points}
                        dataKey="grade"
                        name={course.subjectCode}
                        type="linear"
                        stroke={course.color}
                        strokeWidth={2.5}
                        dot={(props) => (
                            <SubjectDot
                                key={`${course.enrolmentId}-${props.index}`}
                                {...props}
                                {...dotProps}
                                reached={props.payload?.step === reachedStep}
                            />
                        )}
                        activeDot={false}
                        isAnimationActive={false}
                        connectNulls={false}
                    />
                );
            })}
        </HistoryPlot>
    );
}
