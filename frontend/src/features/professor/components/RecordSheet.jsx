// One term's sheet of the class record (spec/roles/professor.md §5, §9, §11,
// T-JM-86), laid out like the professor's own grading sheet: a row per
// student; the group rows, the Number of items row and the task row; the raw
// scores, then the computed columns (read only); and the footer rows. The
// sheet scrolls inside its own area, keeping the names and the header rows in
// view. Arrow keys, Tab, Enter and Shift+Enter move between cells.
import { EllipsisVerticalIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cellKey, formatSheetNumber } from "@/features/professor/lib/record";
import { cn } from "@/lib/utils";

const NAME_CELL = "sticky left-0 z-10 w-40 min-w-40 border-r border-border px-3 py-2 text-left";
const HEAD = "border-b border-l border-border px-2 py-2 text-center font-semibold";
const SCORE_INPUT = "h-control w-16 px-1 text-center tabular-nums";
const FOOTER_ROWS = [
    ["passed", "Passed"],
    ["failed", "Failed"],
    ["rate", "Pass rate"],
    ["attained", "Attainment"],
];

// Moves focus to the cell at (row, column) of this sheet, if there is one.
function focusCell(table, row, column) {
    table?.querySelector(`[data-row="${row}"][data-column="${column}"]`)?.focus();
}

// What a footer row shows under a computed column: who passed, under the term
// grade; an outcome's attainment, under its criterion.
function footerText(row, column, footers) {
    if (column.kind === "term") {
        const { passed, failed, rate } = footers.pass;
        if (row === "passed") return String(passed);
        if (row === "failed") return String(failed);
        if (row === "rate") return rate === null ? "no grades yet" : `${rate}%`;
        return "";
    }
    const outcome = column.kind === "criterion" ? footers.outcomes[column.id] : null;
    if (!outcome) return "";
    if (row === "passed") return `${outcome.passed} at or above`;
    if (row === "failed") return `${outcome.below} below`;
    if (row === "rate") return outcome.rate === null ? "no grades yet" : `${outcome.rate}%`;
    if (outcome.rate === null) return "";
    return `${outcome.label}: ${outcome.attained ? "Attained" : "Not attained"}`;
}

// A saved task's menu, on its title: Edit details and Delete task.
function TaskMenu({ title, onEdit, onDelete }) {
    return (
        <Popover>
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Menu for ${title}`}
                    />
                }
            >
                <EllipsisVerticalIcon aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="start" className="flex w-auto flex-col gap-1 p-1">
                <Button type="button" variant="ghost" className="justify-start" onClick={onEdit}>
                    Edit details
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    className="justify-start text-destructive"
                    onClick={onDelete}
                >
                    Delete task
                </Button>
            </PopoverContent>
        </Popover>
    );
}

function CellMessage({ children }) {
    return (
        <p className="m-0 mt-1 w-28 text-left type-small font-normal text-destructive">
            {children}
        </p>
    );
}

// columns: getSheetColumns. rows: [{ entry (the roster's), values (the
// computed columns') }]. edits and savedCells: the record's. cellErrors: {
// key: message }. taskErrors: { ref: { title, maxScore } }. footers: { pass,
// outcomes }. itemsBelow: the Number of items row under the task row.
// changesFor(key): a cell's score changes. Each on… reports an edit.
export function RecordSheet({
    termLabel,
    columns,
    rows,
    cellText,
    cellErrors,
    taskErrors,
    footers,
    itemsBelow,
    changesFor,
    onTaskChange,
    onScoreChange,
    onPaste,
    onEditTask,
    onDeleteTask,
    onShowChanges,
}) {
    const { depth, groupRows, raw, computed } = columns;
    const width = 1 + raw.length + computed.length;
    const titleRow = itemsBelow ? 0 : 1;
    const itemsRow = itemsBelow ? 1 : 0;
    const labelOf = (column) =>
        column.placeholder
            ? `a new ${column.leafName} task`
            : column.recordTask.title || "the new task";

    function handleKeyDown(event) {
        const target = event.target;
        if (!target.dataset?.row) return;
        const row = Number(target.dataset.row);
        const column = Number(target.dataset.column);
        const atStart = target.selectionStart === 0 && target.selectionEnd === 0;
        const atEnd = target.selectionStart === target.value.length;
        const moves = {
            ArrowUp: [row - 1, column],
            ArrowDown: [row + 1, column],
            Enter: [event.shiftKey ? row - 1 : row + 1, column],
            ArrowLeft: atStart ? [row, column - 1] : null,
            ArrowRight: atEnd ? [row, column + 1] : null,
        };
        const move = moves[event.key];
        if (!move) return;
        event.preventDefault();
        focusCell(event.currentTarget, ...move);
    }

    const titleCells = raw.map((column, index) => {
        const errors = taskErrors[column.ref] ?? {};
        const item = column.recordTask;
        return (
            <th
                key={`${column.leafId}-${index}`}
                scope="col"
                className={cn(HEAD, "align-top font-normal", column.placeholder && "bg-secondary")}
            >
                <div className="flex items-center gap-1">
                    <Input
                        className="h-control w-24 px-2"
                        aria-label={`Task name of ${labelOf(column)}`}
                        placeholder={column.placeholder ? "New task" : undefined}
                        data-row={titleRow}
                        data-column={index}
                        value={item?.title ?? ""}
                        aria-invalid={Boolean(errors.title)}
                        onChange={(event) => onTaskChange(column, "title", event.target.value)}
                    />
                    {item?.task && (
                        <TaskMenu
                            title={item.task.title}
                            onEdit={() => onEditTask(item.task)}
                            onDelete={() => onDeleteTask(item.task)}
                        />
                    )}
                </div>
                {errors.title && <CellMessage>{errors.title}</CellMessage>}
            </th>
        );
    });

    const itemCells = raw.map((column, index) => {
        const errors = taskErrors[column.ref] ?? {};
        return (
            <td
                key={`${column.leafId}-${index}`}
                className={cn(
                    "border-l border-border px-2 py-2 align-top",
                    column.placeholder && "bg-secondary",
                )}
            >
                <Input
                    className={SCORE_INPUT}
                    inputMode="numeric"
                    aria-label={`Number of items of ${labelOf(column)}`}
                    data-row={itemsRow}
                    data-column={index}
                    value={column.recordTask?.maxText ?? ""}
                    aria-invalid={Boolean(errors.maxScore)}
                    onChange={(event) => onTaskChange(column, "maxScore", event.target.value)}
                />
                {errors.maxScore && <CellMessage>{errors.maxScore}</CellMessage>}
            </td>
        );
    });

    const header = {
        title: (
            <tr key="title">
                <th scope="row" className={cn(NAME_CELL, "z-30 bg-muted font-semibold")}>
                    Task
                </th>
                {titleCells}
                {computed.map((column, index) => (
                    <th key={index} scope="col" className={cn(HEAD, "align-bottom")}>
                        {column.kind === "term"
                            ? `${termLabel} grade`
                            : column.kind === "scale"
                              ? "Scale"
                              : column.kind === "descriptor"
                                ? "Descriptor"
                                : column.label}
                    </th>
                ))}
            </tr>
        ),
        items: (
            <tr key="items">
                <th scope="row" className={cn(NAME_CELL, "z-30 bg-muted font-semibold")}>
                    Number of items
                </th>
                {itemCells}
                {computed.map((column, index) => (
                    <td
                        key={index}
                        className="border-l border-border px-2 py-2 text-center text-muted-foreground"
                    >
                        {column.kind === "criterion" ? `${column.share / 100}%` : ""}
                    </td>
                ))}
            </tr>
        ),
    };

    return (
        <div
            role="region"
            aria-label={`${termLabel} sheet`}
            tabIndex={-1}
            className="max-h-record-sheet overflow-auto rounded-lg border border-border"
        >
            <table
                className="border-separate border-spacing-0 type-small"
                onKeyDown={handleKeyDown}
            >
                <thead className="sticky top-0 z-20 bg-muted">
                    {groupRows.map((cells, level) => (
                        <tr key={level}>
                            {level === 0 && (
                                <th
                                    scope="col"
                                    rowSpan={depth}
                                    className={cn(NAME_CELL, "z-30 bg-muted font-semibold")}
                                >
                                    Student
                                </th>
                            )}
                            {cells.map((cell) => (
                                <th
                                    key={cell.id}
                                    scope="colgroup"
                                    colSpan={cell.colSpan}
                                    rowSpan={cell.rowSpan}
                                    className={HEAD}
                                >
                                    {cell.name}
                                </th>
                            ))}
                            {level === 0 && (
                                <th
                                    scope="colgroup"
                                    rowSpan={depth}
                                    colSpan={computed.length}
                                    className={HEAD}
                                >
                                    Computed
                                </th>
                            )}
                        </tr>
                    ))}
                    {itemsBelow ? [header.title, header.items] : [header.items, header.title]}
                </thead>
                <tbody>
                    {rows.length === 0 && (
                        <tr>
                            <td colSpan={width} className="px-3 py-4 text-muted-foreground">
                                Students show here once they join the class.
                            </td>
                        </tr>
                    )}
                    {rows.map(({ entry, values }, rowIndex) => (
                        <tr key={entry.id}>
                            <th
                                scope="row"
                                className={cn(
                                    NAME_CELL,
                                    "border-t bg-card font-normal wrap-anywhere",
                                )}
                            >
                                {entry.name}
                            </th>
                            {raw.map((column, index) => {
                                const key = cellKey(entry.id, column.ref);
                                const error = cellErrors[key];
                                const history = column.placeholder ? [] : changesFor(key);
                                return (
                                    <td
                                        key={`${column.leafId}-${index}`}
                                        className={cn(
                                            "border-t border-l border-border px-2 py-2 align-top",
                                            column.placeholder && "bg-secondary",
                                        )}
                                    >
                                        <Input
                                            className={SCORE_INPUT}
                                            inputMode="numeric"
                                            aria-label={`${column.placeholder ? `New ${column.leafName} task` : labelOf(column)} for ${entry.name}`}
                                            data-row={rowIndex + 2}
                                            data-column={index}
                                            value={cellText(entry.id, column)}
                                            aria-invalid={Boolean(error)}
                                            onChange={(event) =>
                                                onScoreChange(entry.id, column, event.target.value)
                                            }
                                            onPaste={(event) => onPaste(event, rowIndex, column)}
                                        />
                                        {error && <CellMessage>{error}</CellMessage>}
                                        {history.length > 0 && (
                                            <Button
                                                type="button"
                                                variant="link"
                                                className="h-auto p-0 type-small tap:min-h-11 tap:min-w-11"
                                                onClick={() => onShowChanges(key, column, entry)}
                                                aria-label={`Changes to ${labelOf(column)} for ${entry.name}`}
                                            >
                                                Changed
                                            </Button>
                                        )}
                                    </td>
                                );
                            })}
                            {values.map((value, index) => (
                                <td
                                    key={index}
                                    className="border-t border-l border-border px-2 py-2 text-right tabular-nums"
                                >
                                    {formatSheetNumber(value)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
                {rows.length > 0 && (
                    <tfoot>
                        <tr>
                            <th
                                scope="row"
                                className={cn(NAME_CELL, "border-t-2 bg-card font-semibold")}
                            >
                                Official grades only.
                            </th>
                            <td colSpan={width - 1} className="border-t-2 border-border" />
                        </tr>
                        {FOOTER_ROWS.map(([row, label]) => (
                            <tr key={row}>
                                <th scope="row" className={cn(NAME_CELL, "bg-card font-semibold")}>
                                    {label}
                                </th>
                                <td colSpan={raw.length} />
                                {computed.map((column, index) => (
                                    <td
                                        key={index}
                                        className="border-l border-border px-2 py-2 text-right whitespace-nowrap"
                                    >
                                        {footerText(row, column, footers)}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tfoot>
                )}
            </table>
        </div>
    );
}
