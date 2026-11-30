// The Recharts part both grade-history charts share (AUDIT G21): the grid,
// the axes and the 75% passing line. Each chart passes its own series (Line,
// ReferenceLine) as children. Only the chart files that are loaded on their
// own (HistoryChartPlot, AllSubjectsPlot) import it, so Recharts stays out of
// the pages' first download (T-JM-50).
import { CartesianGrid, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/ui/chart";
import { resolveColor } from "@/lib/dom/cssColor";
import { PASSING_GRADE } from "@/lib/history";
import { cn } from "@/lib/utils";

// scale: from getChartScale. heightClass: the plot height as a Tailwind
// class. marginTop: room above the plot (for labels drawn over the top line).
export function HistoryPlot({ scale, heightClass, marginTop = 16, children }) {
    const colors = {
        grid: resolveColor("var(--border)"),
        muted: resolveColor("var(--muted-foreground)"),
        passing: resolveColor("var(--destructive)"),
    };

    return (
        <ChartContainer config={{}} className={cn("aspect-auto w-full", heightClass)}>
            <LineChart
                margin={{ top: marginTop, right: 16, bottom: 8, left: 0 }}
                accessibilityLayer={false}
            >
                <CartesianGrid stroke={colors.grid} vertical={false} />
                <XAxis
                    dataKey="step"
                    type="number"
                    domain={scale.xDomain}
                    ticks={scale.xTicks}
                    allowDecimals={false}
                    allowDuplicatedCategory={false}
                    tick={{ fill: colors.muted, fontSize: 12 }}
                    stroke={colors.grid}
                    label={{
                        value: "Tasks",
                        position: "insideBottomRight",
                        offset: -4,
                        fill: colors.muted,
                        fontSize: 12,
                    }}
                />
                <YAxis
                    domain={scale.yDomain}
                    ticks={scale.yTicks}
                    allowDataOverflow
                    unit="%"
                    width={48}
                    tick={{ fill: colors.muted, fontSize: 12 }}
                    stroke={colors.grid}
                />
                <ReferenceLine
                    y={PASSING_GRADE}
                    stroke={colors.passing}
                    strokeDasharray="2 4"
                    strokeWidth={1.5}
                    label={{
                        value: `Passing ${PASSING_GRADE}%`,
                        position: "insideBottomLeft",
                        fill: colors.passing,
                        fontSize: 12,
                    }}
                />
                {children}
            </LineChart>
        </ChartContainer>
    );
}
