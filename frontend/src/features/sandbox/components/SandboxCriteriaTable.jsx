// Step 2 of the sandbox: for each criterion, how many tasks are left, the
// percentage expected on them, and what each one needs.
import { Input } from "@/components/ui/input";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
} from "@/components/ui/input-group";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { formatGrade } from "@/lib/format";
import { formatPercent, weightToShare } from "@/lib/rules";
import { MAX_UPCOMING, toUpcomingCount } from "@/lib/sandbox";
import { cn } from "@/lib/utils";
import { pluralTasks } from "../lib/pluralTasks";

const CRITERIA_COLUMNS = ["Criterion", "Scored so far", "Upcoming tasks", "Expected %", "You need"];
// Criteria table cells. When the sandbox is narrow, each criterion becomes a
// small card: the header row is hidden and each cell shows its own label.
const CELL = "py-3 whitespace-normal @max-xl:p-0";
const CELL_LABEL =
    "mb-1 hidden type-small tracking-wide text-muted-foreground uppercase @max-xl:block";
const CELL_NOTE = "mt-0.5 block type-small text-muted-foreground";
const NUMBER_INPUT = "w-18 bg-card tabular-nums hover:bg-muted";

// criteria: the plan's (getSandboxPlan). suggestion: the score each remaining
// task needs, or null. onChange(criterionId, values): the count or the
// expected percentage changed.
export function SandboxCriteriaTable({ criteria, suggestion, onChange }) {
    return (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
            <Table className="border-collapse @max-xl:block">
                <TableHeader className="@max-xl:sr-only">
                    <TableRow className="hover:bg-transparent">
                        {CRITERIA_COLUMNS.map((column) => (
                            <TableHead
                                key={column}
                                scope="col"
                                className="h-auto bg-muted py-3 type-small tracking-wide whitespace-normal text-muted-foreground uppercase"
                            >
                                {column}
                            </TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody className="@max-xl:block">
                    {criteria.map((criterion) => {
                        const dimmed = criterion.counted ? "" : "opacity-60";
                        return (
                            <TableRow
                                key={criterion.id}
                                className="hover:bg-muted focus-within:bg-secondary focus-within:*:first:shadow-row-active @max-xl:grid @max-xl:grid-cols-2 @max-xl:gap-x-4 @max-xl:gap-y-3 @max-xl:p-4"
                            >
                                <TableHead
                                    scope="row"
                                    className={cn(
                                        "h-auto py-3 font-normal whitespace-normal @max-xl:col-span-2 @max-xl:p-0",
                                        dimmed,
                                    )}
                                >
                                    <span className="type-body font-semibold text-muted-foreground">
                                        {criterion.path.join(" › ")}
                                    </span>
                                    <small className={CELL_NOTE}>
                                        {formatPercent(weightToShare(criterion.weight))} of the term
                                    </small>
                                </TableHead>
                                <TableCell className={cn(CELL, dimmed)}>
                                    <span className={CELL_LABEL}>Scored so far</span>
                                    {criterion.scoredCount === 0 ? (
                                        <span className="text-muted-foreground">None yet</span>
                                    ) : (
                                        <>
                                            <span>{formatGrade(criterion.scoredAverage)}</span>
                                            <small className={CELL_NOTE}>
                                                average of {pluralTasks(criterion.scoredCount)}
                                            </small>
                                        </>
                                    )}
                                </TableCell>
                                <TableCell className={CELL}>
                                    <span className={CELL_LABEL}>Upcoming tasks</span>
                                    <Input
                                        className={NUMBER_INPUT}
                                        type="number"
                                        min="0"
                                        max={MAX_UPCOMING}
                                        step="1"
                                        value={criterion.upcoming}
                                        aria-label={`Upcoming ${criterion.name} tasks not added yet`}
                                        onChange={(event) =>
                                            onChange(criterion.id, {
                                                upcoming: toUpcomingCount(event.target.value),
                                            })
                                        }
                                    />
                                    {criterion.openTasks > 0 && (
                                        <small className={CELL_NOTE}>
                                            + {criterion.openTasks} added without a score
                                        </small>
                                    )}
                                </TableCell>
                                <TableCell className={CELL}>
                                    <span className={CELL_LABEL}>Expected %</span>
                                    <InputGroup className="w-24 bg-card hover:bg-muted reading-easier:w-28">
                                        <InputGroupInput
                                            className="tabular-nums"
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="any"
                                            placeholder="Auto"
                                            value={criterion.expected ?? ""}
                                            aria-label={`Expected percentage for remaining ${criterion.name} tasks (leave empty to calculate)`}
                                            onChange={(event) => {
                                                const raw = event.target.value;
                                                const value = Number(raw);
                                                onChange(criterion.id, {
                                                    expected:
                                                        raw === "" || !Number.isFinite(value)
                                                            ? null
                                                            : Math.max(0, Math.min(100, value)),
                                                });
                                            }}
                                        />
                                        <InputGroupAddon align="inline-end">
                                            <InputGroupText aria-hidden="true">%</InputGroupText>
                                        </InputGroupAddon>
                                    </InputGroup>
                                </TableCell>
                                <TableCell className={cn(CELL, dimmed)}>
                                    <span className={CELL_LABEL}>You need</span>
                                    {!criterion.counted ? (
                                        <span className="text-muted-foreground">
                                            Not counted (no tasks)
                                        </span>
                                    ) : criterion.slots === 0 ? (
                                        <span className="text-muted-foreground">Done</span>
                                    ) : criterion.usesRequired ? (
                                        <strong className="type-body font-bold whitespace-nowrap text-primary">
                                            {suggestion === null ? "—" : formatGrade(suggestion)}
                                            {/* The number stays on one line; the note
                                                                        wraps, so the column fits at 768. */}
                                            <small
                                                className={cn(
                                                    CELL_NOTE,
                                                    "font-normal whitespace-normal",
                                                )}
                                            >
                                                each · {pluralTasks(criterion.slots)}
                                            </small>
                                        </strong>
                                    ) : (
                                        <span>
                                            {formatGrade(criterion.expected)}
                                            <small className={CELL_NOTE}>your estimate</small>
                                        </span>
                                    )}
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
}
