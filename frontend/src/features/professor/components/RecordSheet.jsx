// One term's sheet of the class record (spec/roles/professor.md §5, §9, §10,
// §11, T-JM-86, T-JM-87), laid out like the professor's own grading sheet: a
// row per student; the group rows, the Number of items row and the task row;
// the raw scores, then the computed columns (read only), then with attendance
// on a column per session of the term with Absences and Status; and the
// footer rows. The sheet scrolls inside its own area, keeping the names and
// the header rows in view. Arrow keys, Tab, Enter and Shift+Enter move between
// cells, skipping the computed columns.
import { EllipsisVerticalIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cellKey, formatSheetNumber } from "@/features/professor/lib/record";
import { formatSessionDate } from "@/features/professor/lib/recordAttendance";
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

// Moves focus a step from (row, column) of this sheet, past rows that have no
// cell there (the Number of items row has none under a session's date).
function focusCell(table, row, column, [rowStep, columnStep]) {
    for (let step = 1; step <= 3; step += 1) {
        const cell = table?.querySelector(
            `[data-row="${row + rowStep * step}"][data-column="${column + columnStep * step}"]`,
        );
        if (cell) return cell.focus();
    }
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

// A saved task's or session's menu, on its title or date. items: [[label,
// onClick, destructive]].
function ColumnMenu({ label, items }) {
    return (
        <Popover>
            <PopoverTrigger
                render={<Button type="button" variant="ghost" size="icon-sm" aria-label={label} />}
            >
                <EllipsisVerticalIcon aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="start" className="flex w-auto flex-col gap-1 p-1">
                {items.map(([text, onClick, destructive]) => (
                    <Button
                        key={text}
                        type="button"
                        variant="ghost"
                        className={cn("justify-start", destructive && "text-destructive")}
                        onClick={onClick}
                    >
                        {text}
                    </Button>
                ))}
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
// computed columns'), attendance (the term's { absences, status }) }].
// cellText(enrolmentId, column). cellErrors: { key: message }. taskErrors: {
// ref: { title, maxScore } }. footers: { pass, outcomes }. itemsBelow: the
// Number of items row under the task row. changesFor(key): a cell's score
// changes. attendance: null while the class doesn't take it, else { columns
// (the term's sessions, then the empty one: { ref, heldOn, session,
// placeholder }), markText(enrolmentId, column), isPresent(enrolmentId,
// column), markErrors, sessionErrors, onDateChange, onMarkChange,
// onDeleteSession }. Each on… reports an edit.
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
    attendance = null,
}) {
    const { depth, groupRows, raw, computed } = columns;
    const sessions = attendance?.columns ?? [];
    const attendanceWidth = attendance ? sessions.length + 2 : 0;
    const width = 1 + raw.length + computed.length + attendanceWidth;
    // Session cells continue the raw columns' numbers, so the keys skip the computed ones.
    const sessionColumn = (index) => raw.length + index;
    const dateLabel = (column) =>
        column.placeholder
            ? "Date of a new session"
            : column.session
              ? formatSessionDate(column.heldOn)
              : "Date of the new session";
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
        focusCell(event.currentTarget, row, column, [move[0] - row, move[1] - column]);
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
                        <ColumnMenu
                            label={`Menu for ${item.task.title}`}
                            items={[
                                ["Edit details", () => onEditTask(item.task)],
                                ["Delete task", () => onDeleteTask(item.task), true],
                            ]}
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
                {sessions.map((column, index) => (
                    <th
                        key={`session-${index}`}
                        scope="col"
                        className={cn(
                            HEAD,
                            "align-top font-normal",
                            column.placeholder && "bg-secondary",
                        )}
                    >
                        {column.session ? (
                            <div className="flex items-center justify-center gap-1 font-semibold whitespace-nowrap">
                                {formatSessionDate(column.heldOn)}
                                <ColumnMenu
                                    label={`Menu for the session on ${formatSessionDate(column.heldOn)}`}
                                    items={[
                                        [
                                            "Delete session",
                                            () => attendance.onDeleteSession(column.session),
                                            true,
                                        ],
                                    ]}
                                />
                            </div>
                        ) : (
                            <Input
                                type="date"
                                className="h-control w-40 px-2"
                                aria-label={dateLabel(column)}
                                data-row={titleRow}
                                data-column={sessionColumn(index)}
                                value={column.heldOn ?? ""}
                                aria-invalid={Boolean(attendance.sessionErrors[column.ref])}
                                onChange={(event) =>
                                    attendance.onDateChange(column, event.target.value)
                                }
                            />
                        )}
                        {attendance.sessionErrors[column.ref] && (
                            <CellMessage>{attendance.sessionErrors[column.ref]}</CellMessage>
                        )}
                    </th>
                ))}
                {attendance && (
                    <>
                        <th scope="col" className={cn(HEAD, "align-bottom")}>
                            Absences
                        </th>
                        <th scope="col" className={cn(HEAD, "align-bottom")}>
                            Status
                        </th>
                    </>
                )}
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
                {attendance && <td colSpan={attendanceWidth} className="border-l border-border" />}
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
                            {level === 0 && attendance && (
                                <th
                                    scope="colgroup"
                                    rowSpan={depth}
                                    colSpan={attendanceWidth}
                                    className={HEAD}
                                >
                                    Attendance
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
                    {rows.map(({ entry, values, attendance: summary }, rowIndex) => (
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
                            {sessions.map((column, index) => {
                                const key = cellKey(entry.id, column.ref);
                                const error = attendance.markErrors[key];
                                return (
                                    <td
                                        key={`session-${index}`}
                                        className={cn(
                                            "border-t border-l border-border px-2 py-2 align-top",
                                            column.placeholder && "bg-secondary",
                                        )}
                                    >
                                        <Input
                                            className={cn(
                                                SCORE_INPUT,
                                                attendance.isPresent(entry.id, column) &&
                                                    "text-muted-foreground",
                                            )}
                                            aria-label={`${dateLabel(column)} for ${entry.name}`}
                                            data-row={rowIndex + 2}
                                            data-column={sessionColumn(index)}
                                            value={attendance.markText(entry.id, column)}
                                            aria-invalid={Boolean(error)}
                                            onChange={(event) =>
                                                attendance.onMarkChange(
                                                    entry.id,
                                                    column,
                                                    event.target.value,
                                                )
                                            }
                                        />
                                        {error && <CellMessage>{error}</CellMessage>}
                                    </td>
                                );
                            })}
                            {attendance && (
                                <>
                                    <td className="border-t border-l border-border px-2 py-2 text-right tabular-nums">
                                        {formatSheetNumber(summary.absences)}
                                    </td>
                                    <td className="border-t border-l border-border px-2 py-2">
                                        {summary.status}
                                    </td>
                                </>
                            )}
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
                                {attendance && <td colSpan={attendanceWidth} />}
                            </tr>
                        ))}
                    </tfoot>
                )}
            </table>
        </div>
    );
}
