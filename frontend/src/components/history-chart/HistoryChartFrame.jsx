// The box both grade-history charts share (AUDIT G21): the plot with
// its tooltip and the legend in one box, and the "Show as a table" fallback. Each chart
// passes its plot (HistoryPlot with its own series), legend and table.
// The plots are loaded on their own (T-JM-50): until one arrives, a
// placeholder of the same height holds its place, so nothing moves.
import { Suspense } from "react";
import { ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { HistoryEmpty } from "./HistoryEmpty";

// plot: the chart itself. plotRef: for the point tooltips (usePointHover).
// ariaLabel: the chart described in words. overlay: drawn over the plot (the
// tooltip). emptyMessage: shown instead of the plot when nothing is plotted.
// heightClass: the plot's height as a Tailwind class, for the placeholder.
export function HistoryChartFrame({
    plot,
    plotRef,
    ariaLabel,
    overlay,
    emptyMessage,
    legend,
    table,
    heightClass,
}) {
    return (
        <>
            <div className="min-w-0 rounded-xl border border-border bg-linear-to-b from-background to-card to-45%">
                {emptyMessage ? (
                    <HistoryEmpty>{emptyMessage}</HistoryEmpty>
                ) : (
                    <div
                        ref={plotRef}
                        role="img"
                        aria-label={ariaLabel}
                        className="relative min-w-0 pt-3 pr-1"
                    >
                        <Suspense
                            fallback={
                                <Skeleton
                                    data-slot="history-plot-placeholder"
                                    className={cn("w-full motion-reduce:animate-none", heightClass)}
                                />
                            }
                        >
                            {plot}
                        </Suspense>
                        {overlay}
                    </div>
                )}
                {legend}
            </div>
            {table && (
                <Collapsible>
                    <CollapsibleTrigger
                        render={
                            <Button
                                variant="outline"
                                size="sm"
                                className="group/table w-fit text-primary"
                            />
                        }
                    >
                        <ChevronRightIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                            className="transition-transform group-aria-expanded/table:rotate-90"
                        />
                        Show as a table
                    </CollapsibleTrigger>
                    <CollapsibleContent className="mt-2.5 flex flex-col gap-3">
                        {table}
                    </CollapsibleContent>
                </Collapsible>
            )}
        </>
    );
}
