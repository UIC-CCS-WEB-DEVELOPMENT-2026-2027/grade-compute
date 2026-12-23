// Dashboard chart: one line per subject for the chosen term (this
// semester's subjects), each with its target as a dashed line in the same
// color, the 75% passing line, and a "target reached" marker on the latest
// task when it is at or above the target. Chips show or
// hide subjects. Clicking a point opens that subject at that task.
import { lazy, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { resolveColor } from "@/lib/dom/cssColor";
import { getCriteriaColor } from "@/lib/rules";
import { describeTarget, getChartScale, getCoursesHistory, PASSING_GRADE } from "@/lib/history";
import { TERMS, getTermLabel } from "@/lib/terms";
import { HistoryTooltip } from "@/components/history-chart/HistoryTooltip";
import { usePointHover } from "@/hooks/usePointHover";
import { formatGrade } from "@/lib/format";
import { cn } from "@/lib/utils";
import { HistoryCard } from "./HistoryCard";
import { HistoryChartFrame } from "@/components/history-chart/HistoryChartFrame";
import { HistoryLegend } from "@/components/history-chart/HistoryLegend";
import { HistoryTable } from "@/components/history-chart/HistoryTable";

// The plot holds Recharts, so it loads on its own, after the card's text
// (T-JM-50). lazy() needs a default export.
const AllSubjectsPlot = lazy(() =>
    import("./AllSubjectsPlot").then((m) => ({ default: m.AllSubjectsPlot })),
);

const PLOT_HEIGHT = "h-80";

// Strong colors first so the first lines read well on white.
const LINE_COLOR_ORDER = [1, 4, 3, 5, 2, 8, 7, 6];

function lineColor(index) {
    return resolveColor(getCriteriaColor(LINE_COLOR_ORDER[index % LINE_COLOR_ORDER.length]));
}

// enrolments: this semester's (GET /api/enrolments); undefined while they
// load, which shows the chart's shape. initialTerm: "prelim" etc.
// onAddSubject(): opens the add-subject form (the empty state's button).
export function AllSubjectsHistory({ enrolments, initialTerm = "prelim", onAddSubject }) {
    const navigate = useNavigate();
    const { plotRef, store, show, hide } = usePointHover();
    // What each dot needs to open and close the tooltip.
    const hover = { show, hide };
    const [termKey, setTermKey] = useState(initialTerm);
    const [hiddenIds, setHiddenIds] = useState(() => new Set());
    const termLabel = getTermLabel(termKey);

    const courses = getCoursesHistory(enrolments, termKey).map((course, index) => ({
        ...course,
        color: lineColor(index),
    }));
    const visible = courses.filter((course) => !hiddenIds.has(course.enrolmentId));
    const plotted = visible.filter((course) => course.points.length > 0);
    const scale = getChartScale(
        [
            ...plotted.flatMap((course) => course.points.map((point) => point.grade)),
            ...plotted.map((course) => course.target),
            PASSING_GRADE,
        ],
        Math.max(1, ...plotted.map((course) => course.points.length)),
    );
    const allShown = hiddenIds.size === 0;

    function toggle(enrolmentId) {
        setHiddenIds((current) => {
            const next = new Set(current);
            if (next.has(enrolmentId)) next.delete(enrolmentId);
            else next.add(enrolmentId);
            return next;
        });
    }

    function openTask(course, point) {
        const task = point.taskId ? `&task=${encodeURIComponent(point.taskId)}` : "";
        navigate(`/student/subject/${course.enrolmentId}?term=${termKey}${task}`);
    }

    const legend = (
        <HistoryLegend
            items={[
                {
                    mark: "h-0.75 w-4.5 rounded-xs bg-primary",
                    text: "Grade so far (filled dot: official, hollow: yours)",
                },
                {
                    mark: "w-4.5 border-t-2 border-dashed border-foreground",
                    text: "Target, in the subject's color",
                },
                {
                    mark: "w-4.5 border-t-2 border-dotted border-destructive",
                    text: "Passing grade",
                },
                { mark: "size-2.5 rounded-full border-2 border-success", text: "Target reached" },
            ]}
        />
    );

    const table = visible
        .filter((course) => course.points.length > 0)
        .map((course) => (
            <HistoryTable
                key={course.enrolmentId}
                caption={`${course.subjectCode} ${course.subjectName} · ${describeTarget(course)}`}
                points={course.points}
                actionLabel="Open task"
                onSelect={(point) => openTask(course, point)}
            />
        ));

    return (
        <HistoryCard
            titleId="all-history-title"
            title={`${termLabel} Grade History`}
            description={
                <>
                    Each subject&apos;s {termLabel} grade after every scored task. Dashed lines are
                    targets in the subject&apos;s color. Click a point to open that task.
                </>
            }
            contentClassName="flex flex-col gap-3"
            actions={
                <ToggleGroup
                    aria-label="Term shown"
                    value={[termKey]}
                    onValueChange={(value) => {
                        if (value[0]) setTermKey(value[0]);
                    }}
                    className="flex-wrap gap-0.5 rounded-full border border-border bg-muted p-0.5"
                >
                    {TERMS.map((term) => (
                        <ToggleGroupItem
                            key={term.key}
                            value={term.key}
                            className="rounded-full px-3.5 font-normal text-muted-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                        >
                            {term.label}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            }
        >
            {enrolments === undefined ? (
                <div className="flex flex-col gap-3" aria-busy="true">
                    <span className="sr-only">Loading the grade history…</span>
                    <div className="flex flex-wrap gap-2">
                        <Skeleton className="h-control-sm w-24 rounded-full" />
                        <Skeleton className="h-control-sm w-32 rounded-full" />
                        <Skeleton className="h-control-sm w-32 rounded-full" />
                    </div>
                    <Skeleton className={cn(PLOT_HEIGHT, "w-full")} />
                </div>
            ) : courses.length === 0 ? (
                <EmptyState
                    title="No grade history yet"
                    description={`Each subject's ${termLabel} grade shows here after its first scored task.`}
                    actions={onAddSubject && <Button onClick={onAddSubject}>Add subject</Button>}
                />
            ) : (
                <>
                    <div
                        className="flex flex-wrap gap-2"
                        role="group"
                        aria-label="Subjects shown in the chart"
                    >
                        <Button
                            variant="outline"
                            size="sm"
                            className="rounded-full font-normal text-primary"
                            onClick={() =>
                                setHiddenIds(
                                    allShown
                                        ? new Set(courses.map((course) => course.enrolmentId))
                                        : new Set(),
                                )
                            }
                        >
                            {allShown ? "Hide all" : "Show all"}
                        </Button>
                        {courses.map((course) => (
                            <Toggle
                                key={course.enrolmentId}
                                variant="outline"
                                pressed={!hiddenIds.has(course.enrolmentId)}
                                onPressedChange={() => toggle(course.enrolmentId)}
                                title={course.subjectName}
                                className="group/chip rounded-full bg-card px-3 font-normal text-muted-foreground aria-pressed:border-primary aria-pressed:bg-secondary aria-pressed:text-foreground"
                            >
                                <i
                                    className="size-2.5 rounded-full bg-(--chip-color) opacity-35 group-aria-pressed/chip:opacity-100"
                                    style={{ "--chip-color": course.color }}
                                    aria-hidden="true"
                                />
                                {course.subjectCode}
                                <small className="type-small font-normal text-muted-foreground">
                                    {course.points.length === 0
                                        ? "no scores"
                                        : course.reachedIndex >= 0
                                          ? "target reached"
                                          : describeTarget(course)}
                                </small>
                            </Toggle>
                        ))}
                    </div>

                    <HistoryChartFrame
                        plot={
                            <AllSubjectsPlot
                                plotted={plotted}
                                scale={scale}
                                heightClass={PLOT_HEIGHT}
                                onSelect={openTask}
                                hover={hover}
                            />
                        }
                        plotRef={plotRef}
                        ariaLabel={`${termLabel} grade after each task for ${plotted
                            .map(
                                (course) =>
                                    `${course.subjectCode} (latest ${formatGrade(course.points.at(-1)?.grade)}, ${describeTarget(course)})`,
                            )
                            .join(", ")}. The same data is in the table below.`}
                        overlay={<HistoryTooltip store={store} />}
                        emptyMessage={
                            plotted.length > 0
                                ? null
                                : visible.length === 0
                                  ? "Choose at least one subject above to see its line."
                                  : `The subjects you chose have no scored tasks for ${termLabel} yet.`
                        }
                        legend={legend}
                        table={table}
                        heightClass={PLOT_HEIGHT}
                    />
                </>
            )}
        </HistoryCard>
    );
}
