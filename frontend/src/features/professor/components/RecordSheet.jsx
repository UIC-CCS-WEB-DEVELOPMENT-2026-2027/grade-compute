// One term's sheet of the class record (spec/roles/professor.md §5, §9, §10,
// §11, T-JM-86 to T-JM-88), laid out like the professor's own grading sheet: a
// row per student; the group rows, the Number of items row and the task row;
// the raw scores, then the computed columns (read only), then with attendance
// on a column per session of the term with Absences and Status; and the
// footer rows. The sheet scrolls inside its own area, keeping the names and
// the header rows in view.
//
// Keys: arrows, Tab, Enter and Shift+Enter move between cells, skipping the
// computed columns; Shift with an arrow, or dragging, selects a block of
// scores or marks; Delete clears it, Ctrl+D fills it down and Ctrl+R right;
// Ctrl+C copies it (the copy event). Pasting into a name pastes by name. Each
// group heading and the computed columns' heading collapse; the name, term
// grade and Absences headings sort the rows.
import { useRef, useState } from "react";
import { ChevronDownIcon, ChevronRightIcon, EllipsisVerticalIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cellKey, formatSheetNumber } from "@/features/professor/lib/record";
import { formatSessionDate } from "@/features/professor/lib/recordAttendance";
import { blockCells } from "@/features/professor/lib/recordShortcuts";
import { cn } from "@/lib/utils";

const NAME_CELL = "sticky left-0 z-10 w-40 min-w-40 border-r border-border px-3 py-2 text-left";
const HEAD = "border-b border-l border-border px-2 py-2 text-center font-semibold";
const SCORE_INPUT = "h-control w-16 px-1 text-center tabular-nums";
const FOLDED = "w-10 min-w-10 border-l border-border bg-muted";
const FOOTER_ROWS = [
    ["passed", "Passed"],
    ["failed", "Failed"],
    ["rate", "Pass rate"],
    ["attained", "Attainment"],
];
const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
// The Status column's colours, beside its word (spec/roles/professor.md §11).
const STATUS_STYLES = {
    Consult: "bg-warning-soft font-semibold",
    Drop: "bg-warning-soft font-semibold text-destructive",
};

// The cell a step from (row, column) of this sheet, past rows that have no
// cell there (the Number of items row has none under a session's date).
function cellFrom(table, row, column, [rowStep, columnStep]) {
    for (let step = 1; step <= 3; step += 1) {
        const cell = table?.querySelector(
            `[data-row="${row + rowStep * step}"][data-column="${column + columnStep * step}"]`,
        );
        if (cell) return cell;
    }
    return null;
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
// onClick, destructive]]; note: a line under them. Choosing an item closes it.
function ColumnMenu({ label, items, note = null }) {
    const [open, setOpen] = useState(false);
    return (
        <Popover open={open} onOpenChange={setOpen}>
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
                        onClick={() => {
                            setOpen(false);
                            onClick();
                        }}
                    >
                        {text}
                    </Button>
                ))}
                {note && (
                    <p className="m-0 max-w-56 px-2 pb-1 type-small text-muted-foreground">
                        {note}
                    </p>
                )}
            </PopoverContent>
        </Popover>
    );
}

// A heading that collapses its columns to one narrow column and back.
function CollapseButton({ name, collapsed, onToggle }) {
    const Icon = collapsed ? ChevronRightIcon : ChevronDownIcon;
    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={!collapsed}
            aria-label={`${collapsed ? "Show" : "Hide"} the ${name} columns`}
            className="font-semibold"
            onClick={onToggle}
        >
            <Icon data-icon="inline-start" aria-hidden="true" />
            {collapsed ? null : name}
        </Button>
    );
}

// A heading that sorts the rows: by name, term grade or absences.
function SortButton({ label, by, sort, onSort }) {
    const active = sort.by === by;
    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            className="font-semibold"
            onClick={() => onSort(by)}
        >
            {label}
            <span aria-hidden="true">{active ? (sort.descending ? " ↓" : " ↑") : ""}</span>
        </Button>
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
// computed columns'), attendance (the term's { absences, status }) }], in the
// order shown. cellText(enrolmentId, column). cellErrors: { key: message }.
// taskErrors: { ref: { title, maxScore } }. footers: { pass, outcomes }.
// itemsBelow: the Number of items row under the task row. passingGrade: the
// rule's. changesFor(key): a cell's score changes. selection: { anchor, focus }
// in data-row and data-column numbers, or null. sort: { by, descending }.
// zeroNote: the task menu's line when the rule already counts empty tasks as
// 0. addNextLabel(column): what "+ add next" adds. attendance: null while the
// class doesn't take it, else { columns (the term's sessions, then the empty
// one), markText, isPresent, markErrors, sessionErrors, meetingLabel,
// onDateChange, onMarkChange, onDeleteSession, onRestoreSession, onAddMeeting
// }. Each on… reports what the professor did. A task or session deleted in the
// record (T-JM-96) is struck through and read only until it's restored.
export function RecordSheet({
    termLabel,
    columns,
    rows,
    cellText,
    cellErrors,
    taskErrors,
    footers,
    itemsBelow,
    passingGrade,
    changesFor,
    selection = null,
    sort,
    zeroNote = null,
    addNextLabel,
    onSelect,
    onSort,
    onToggleCollapse,
    onTaskChange,
    onScoreChange,
    onPaste,
    onPasteByName,
    onCopy,
    onClear,
    onFill,
    onAddNext,
    onFillZero,
    onEditTask,
    onDeleteTask,
    onRestoreTask,
    onShowChanges,
    attendance = null,
}) {
    const tableRef = useRef(null);
    const extending = useRef(false);
    const { depth, groupRows, raw, computed, computedCollapsed } = columns;
    const sessions = attendance?.columns ?? [];
    const computedWidth = computedCollapsed ? 1 : computed.length;
    const attendanceWidth = attendance ? sessions.length + 2 : 0;
    const width = 1 + raw.length + computedWidth + attendanceWidth;
    const titleRow = itemsBelow ? 0 : 1;
    const itemsRow = itemsBelow ? 1 : 0;
    // Session cells continue the raw columns' numbers, so the keys skip the computed ones.
    const sessionColumn = (index) => raw.length + index;
    const labelOf = (column) =>
        column.placeholder
            ? `a new ${column.leafName} task`
            : column.recordTask.title || "the new task";
    const dateLabel = (column) =>
        column.placeholder
            ? "Date of a new session"
            : column.session
              ? formatSessionDate(column.heldOn)
              : "Date of the new session";
    const many =
        selection &&
        (selection.anchor.row !== selection.focus.row ||
            selection.anchor.column !== selection.focus.column);
    const selected = new Set(
        many
            ? blockCells(selection)
                  .flat()
                  .map(([row, column]) => `${row}:${column}`)
            : [],
    );
    const inSelection = (row, column) => selected.has(`${row}:${column}`);
    const termIndex = computed.findIndex((column) => column.kind === "term");
    const ariaSort = (by) =>
        sort.by === by ? (sort.descending ? "descending" : "ascending") : undefined;

    function moveTo(cell, extend) {
        if (!cell) return;
        const at = { row: Number(cell.dataset.row), column: Number(cell.dataset.column) };
        extending.current = extend;
        cell.focus();
        extending.current = false;
        if (extend) onSelect({ anchor: selection?.anchor ?? at, focus: at });
    }

    function handleKeyDown(event) {
        const target = event.target;
        if (!target.dataset?.row) return;
        const row = Number(target.dataset.row);
        const column = Number(target.dataset.column);
        const body = row >= 2;
        const modifier = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();
        if (body && modifier && (key === "d" || key === "r")) {
            event.preventDefault();
            onFill(key === "d" ? "down" : "right");
            return;
        }
        if (body && many && (event.key === "Delete" || event.key === "Backspace")) {
            event.preventDefault();
            onClear();
            return;
        }
        if (body && event.shiftKey && ARROWS[event.key]) {
            event.preventDefault();
            moveTo(cellFrom(event.currentTarget, row, column, ARROWS[event.key]), true);
            return;
        }
        const atStart = target.selectionStart === 0 && target.selectionEnd === 0;
        const atEnd = target.selectionStart === target.value.length;
        // Enter from the Number of items row goes on to the first student's score.
        const enterDown = row === itemsRow && !itemsBelow ? [2 - row, 0] : [1, 0];
        const moves = {
            ArrowUp: [-1, 0],
            ArrowDown: [1, 0],
            Enter: event.shiftKey ? [-1, 0] : enterDown,
            ArrowLeft: atStart ? [0, -1] : null,
            ArrowRight: atEnd ? [0, 1] : null,
        };
        const move = moves[event.key];
        if (!move) return;
        event.preventDefault();
        moveTo(cellFrom(event.currentTarget, row, column, move), false);
    }

    // Focusing a student's cell (not by Shift+arrow) chooses it alone.
    function handleFocus(event) {
        const row = Number(event.target.dataset?.row);
        if (extending.current || !(row >= 2)) return;
        const at = { row, column: Number(event.target.dataset.column) };
        onSelect({ anchor: at, focus: at });
    }

    const cellPointer = (row, column) => ({
        onMouseDown: (event) => {
            if (event.shiftKey && selection) {
                onSelect({ anchor: selection.anchor, focus: { row, column } });
            }
        },
        onMouseEnter: (event) => {
            if (event.buttons === 1 && selection) {
                onSelect({ anchor: selection.anchor, focus: { row, column } });
            }
        },
    });

    // After "+ add next", its Number of items cell is chosen (spec §11).
    function addNext(column, index) {
        onAddNext(column);
        requestAnimationFrame(() =>
            tableRef.current
                ?.querySelector(`[data-row="${itemsRow}"][data-column="${index}"]`)
                ?.focus(),
        );
    }

    const titleCells = raw.map((column, index) => {
        if (column.folded) {
            return <th key={`folded-${column.foldedId}`} scope="col" className={FOLDED} />;
        }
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
                        className={cn(
                            "h-control w-24 px-2",
                            item?.deleted && "text-muted-foreground line-through",
                        )}
                        aria-label={`Task name of ${labelOf(column)}${item?.deleted ? " (deleted when you save)" : ""}`}
                        placeholder={column.placeholder ? "New task" : undefined}
                        data-row={titleRow}
                        data-column={index}
                        value={item?.title ?? ""}
                        readOnly={item?.deleted}
                        aria-invalid={Boolean(errors.title)}
                        onChange={(event) => onTaskChange(column, "title", event.target.value)}
                    />
                    {item?.task && (
                        <ColumnMenu
                            label={`Menu for ${item.task.title}`}
                            note={item.deleted ? null : zeroNote}
                            items={
                                item.deleted
                                    ? [["Restore task", () => onRestoreTask(item.task)]]
                                    : [
                                          ["Edit details", () => onEditTask(item)],
                                          ["Fill empty cells with 0", () => onFillZero(column)],
                                          ["Delete task", () => onDeleteTask(item.task), true],
                                      ]
                            }
                        />
                    )}
                </div>
                {column.placeholder && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-1 w-full"
                        onClick={() => addNext(column, index)}
                    >
                        + {addNextLabel(column)}
                    </Button>
                )}
                {errors.title && <CellMessage>{errors.title}</CellMessage>}
            </th>
        );
    });

    const itemCells = raw.map((column, index) => {
        if (column.folded) return <td key={`folded-${column.foldedId}`} className={FOLDED} />;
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

    const computedHeading = (column) => {
        if (column.kind === "term") {
            return (
                <SortButton label={`${termLabel} grade`} by="grade" sort={sort} onSort={onSort} />
            );
        }
        if (column.kind === "scale") return "Scale";
        if (column.kind === "descriptor") return "Descriptor";
        return column.label;
    };

    const header = {
        title: (
            <tr key="title">
                <th scope="row" className={cn(NAME_CELL, "z-30 bg-muted font-semibold")}>
                    Task
                </th>
                {titleCells}
                {computedCollapsed ? (
                    <th scope="col" className={FOLDED} />
                ) : (
                    computed.map((column, index) => (
                        <th
                            key={index}
                            scope="col"
                            aria-sort={column.kind === "term" ? ariaSort("grade") : undefined}
                            className={cn(HEAD, "align-bottom")}
                        >
                            {computedHeading(column)}
                        </th>
                    ))
                )}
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
                            <div
                                className={cn(
                                    "flex items-center justify-center gap-1 font-semibold whitespace-nowrap",
                                    column.deleted && "text-muted-foreground line-through",
                                )}
                            >
                                {formatSessionDate(column.heldOn)}
                                {column.deleted && (
                                    <span className="sr-only"> (deleted when you save)</span>
                                )}
                                <ColumnMenu
                                    label={`Menu for the session on ${formatSessionDate(column.heldOn)}`}
                                    items={[
                                        column.deleted
                                            ? [
                                                  "Restore session",
                                                  () => attendance.onRestoreSession(column.session),
                                              ]
                                            : [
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
                        {column.placeholder && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="mt-1 w-full"
                                onClick={attendance.onAddMeeting}
                            >
                                {attendance.meetingLabel}
                            </Button>
                        )}
                        {attendance.sessionErrors[column.ref] && (
                            <CellMessage>{attendance.sessionErrors[column.ref]}</CellMessage>
                        )}
                    </th>
                ))}
                {attendance && (
                    <>
                        <th
                            scope="col"
                            aria-sort={ariaSort("absences")}
                            className={cn(HEAD, "align-bottom")}
                        >
                            <SortButton
                                label="Absences"
                                by="absences"
                                sort={sort}
                                onSort={onSort}
                            />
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
                {computedCollapsed ? (
                    <td className={FOLDED} />
                ) : (
                    computed.map((column, index) => (
                        <td
                            key={index}
                            className="border-l border-border px-2 py-2 text-center text-muted-foreground"
                        >
                            {column.kind === "criterion" ? `${column.share / 100}%` : ""}
                        </td>
                    ))
                )}
                {attendance && <td colSpan={attendanceWidth} className="border-l border-border" />}
            </tr>
        ),
    };

    return (
        <div
            role="region"
            aria-label={`${termLabel} sheet`}
            tabIndex={-1}
            className="relative max-h-record-sheet overflow-auto rounded-lg border border-border"
        >
            <table
                ref={tableRef}
                className="border-separate border-spacing-0 type-small"
                onKeyDown={handleKeyDown}
                onFocus={handleFocus}
                onCopy={onCopy}
            >
                <thead className="sticky top-0 z-20 bg-muted">
                    {groupRows.map((cells, level) => (
                        <tr key={level}>
                            {level === 0 && (
                                <th
                                    scope="col"
                                    rowSpan={depth}
                                    aria-sort={ariaSort("name")}
                                    className={cn(NAME_CELL, "z-30 bg-muted font-semibold")}
                                >
                                    <SortButton
                                        label="Student"
                                        by="name"
                                        sort={sort}
                                        onSort={onSort}
                                    />
                                </th>
                            )}
                            {cells.map((cell) => (
                                <th
                                    key={cell.id}
                                    scope="colgroup"
                                    colSpan={cell.colSpan}
                                    rowSpan={cell.rowSpan}
                                    className={cn(HEAD, cell.collapsed && "px-0")}
                                >
                                    <CollapseButton
                                        name={cell.name}
                                        collapsed={cell.collapsed}
                                        onToggle={() => onToggleCollapse(cell.id)}
                                    />
                                </th>
                            ))}
                            {level === 0 && (
                                <th
                                    scope="colgroup"
                                    rowSpan={depth}
                                    colSpan={computedWidth}
                                    className={cn(HEAD, computedCollapsed && "px-0")}
                                >
                                    <CollapseButton
                                        name="Computed"
                                        collapsed={computedCollapsed}
                                        onToggle={() => onToggleCollapse("computed")}
                                    />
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
                    {rows.map(({ entry, values, attendance: summary }, rowIndex) => {
                        const row = rowIndex + 2;
                        const termGrade = values[termIndex];
                        const below =
                            termGrade !== null &&
                            termGrade !== undefined &&
                            termGrade < passingGrade;
                        return (
                            <tr key={entry.id}>
                                <th
                                    scope="row"
                                    tabIndex={0}
                                    onPaste={onPasteByName}
                                    className={cn(
                                        NAME_CELL,
                                        "border-t bg-card font-normal wrap-anywhere focus-visible:outline-2 focus-visible:-outline-offset-2",
                                    )}
                                >
                                    {entry.name}
                                </th>
                                {raw.map((column, index) => {
                                    if (column.folded) {
                                        return (
                                            <td
                                                key={`folded-${column.foldedId}`}
                                                className={cn(FOLDED, "border-t")}
                                            />
                                        );
                                    }
                                    const key = cellKey(entry.id, column.ref);
                                    const error = cellErrors[key];
                                    const history = column.placeholder ? [] : changesFor(key);
                                    return (
                                        <td
                                            key={`${column.leafId}-${index}`}
                                            {...cellPointer(row, index)}
                                            className={cn(
                                                "border-t border-l border-border px-2 py-2 align-top",
                                                column.placeholder && "bg-secondary",
                                                inSelection(row, index) && "bg-highlight-soft",
                                            )}
                                        >
                                            <Input
                                                className={SCORE_INPUT}
                                                inputMode="numeric"
                                                aria-label={`${column.placeholder ? `New ${column.leafName} task` : labelOf(column)} for ${entry.name}`}
                                                data-row={row}
                                                data-column={index}
                                                value={cellText(entry.id, column)}
                                                readOnly={column.recordTask?.deleted}
                                                aria-invalid={Boolean(error)}
                                                onChange={(event) =>
                                                    onScoreChange(
                                                        entry.id,
                                                        column,
                                                        event.target.value,
                                                    )
                                                }
                                                onPaste={(event) => onPaste(event, row, index)}
                                            />
                                            {error && <CellMessage>{error}</CellMessage>}
                                            {history.length > 0 && (
                                                <Button
                                                    type="button"
                                                    variant="link"
                                                    className="h-auto p-0 type-small tap:min-h-11 tap:min-w-11"
                                                    onClick={() =>
                                                        onShowChanges(key, column, entry)
                                                    }
                                                    aria-label={`Changes to ${labelOf(column)} for ${entry.name}`}
                                                >
                                                    Changed
                                                </Button>
                                            )}
                                        </td>
                                    );
                                })}
                                {computedCollapsed ? (
                                    <td className={cn(FOLDED, "border-t")} />
                                ) : (
                                    values.map((value, index) => (
                                        <td
                                            key={index}
                                            className={cn(
                                                "border-t border-l border-border px-2 py-2 text-right tabular-nums",
                                                index === termIndex &&
                                                    below &&
                                                    "bg-warning-soft font-semibold",
                                            )}
                                        >
                                            {formatSheetNumber(value)}
                                            {index === termIndex && below && (
                                                <span className="sr-only"> Below passing</span>
                                            )}
                                        </td>
                                    ))
                                )}
                                {sessions.map((column, index) => {
                                    const key = cellKey(entry.id, column.ref);
                                    const error = attendance.markErrors[key];
                                    const at = sessionColumn(index);
                                    return (
                                        <td
                                            key={`session-${index}`}
                                            {...cellPointer(row, at)}
                                            className={cn(
                                                "border-t border-l border-border px-2 py-2 align-top",
                                                column.placeholder && "bg-secondary",
                                                inSelection(row, at) && "bg-highlight-soft",
                                            )}
                                        >
                                            <Input
                                                className={cn(
                                                    SCORE_INPUT,
                                                    attendance.isPresent(entry.id, column) &&
                                                        "text-muted-foreground",
                                                )}
                                                aria-label={`${dateLabel(column)} for ${entry.name}`}
                                                data-row={row}
                                                data-column={at}
                                                value={attendance.markText(entry.id, column)}
                                                readOnly={column.deleted}
                                                aria-invalid={Boolean(error)}
                                                onChange={(event) =>
                                                    attendance.onMarkChange(
                                                        entry.id,
                                                        column,
                                                        event.target.value,
                                                    )
                                                }
                                                onPaste={(event) => onPaste(event, row, at)}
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
                                        <td
                                            className={cn(
                                                "border-t border-l border-border px-2 py-2",
                                                STATUS_STYLES[summary.status],
                                            )}
                                        >
                                            {summary.status}
                                        </td>
                                    </>
                                )}
                            </tr>
                        );
                    })}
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
                                {computedCollapsed ? (
                                    <td className={FOLDED} />
                                ) : (
                                    computed.map((column, index) => (
                                        <td
                                            key={index}
                                            className="border-l border-border px-2 py-2 text-right whitespace-nowrap"
                                        >
                                            {footerText(row, column, footers)}
                                        </td>
                                    ))
                                )}
                                {attendance && <td colSpan={attendanceWidth} />}
                            </tr>
                        ))}
                    </tfoot>
                )}
            </table>
        </div>
    );
}
