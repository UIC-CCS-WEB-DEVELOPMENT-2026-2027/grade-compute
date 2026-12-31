// One term's sheet of the class record as a spreadsheet grid
// (spec/roles/professor.md §5, §10, §11; T-JM-96): the W3C ARIA grid pattern
// with a roving tabindex, where a cell is chosen first and edited second, and
// only the cell being edited is a text box. Rows: the group rows, the Number
// of items and task rows, a row per student, and the footer rows. Columns: the
// names, the raw scores with a + column after each criterion's tasks, the
// computed columns (read only), and with attendance on the term's sessions,
// a + column, Absences and Status.
//
// The grid moves the chosen cell (lib/recordGrid.js) and reports everything
// else to ClassRecord, which keeps the selection, the cell being edited and
// the unsaved changes.
import { useEffect, useRef } from "react";
import { ChevronDownIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatSheetNumber } from "@/features/professor/lib/record";
import {
    blockOf,
    cellKind,
    enterFrom,
    isEditable,
    isEntry,
    moveFrom,
} from "@/features/professor/lib/recordGrid";
import { STATUS_STYLES } from "@/features/professor/lib/recordStyles";
import { cn } from "@/lib/utils";

const CELL = "h-record-row border-b border-l border-border px-2 whitespace-nowrap";
const NAME = "sticky left-0 z-10 w-36 max-w-36 truncate border-r text-left sm:w-52 sm:max-w-52";
const FOOTER_LABELS = {
    passed: "Passed",
    failed: "Failed",
    rate: "Pass rate",
    attained: "Attainment",
};
// A criterion's colour (lib/rules.js getCriterionColors, as on its rule's
// pages), written out so Tailwind sees each class: its group heading's tint
// and bar, the bar under its tasks' headings, and the line down its group.
const GROUP_TONE = {
    1: "bg-criteria-1/15 border-t-4 border-t-criteria-1",
    2: "bg-criteria-2/15 border-t-4 border-t-criteria-2",
    3: "bg-criteria-3/15 border-t-4 border-t-criteria-3",
    4: "bg-criteria-4/15 border-t-4 border-t-criteria-4",
    5: "bg-criteria-5/15 border-t-4 border-t-criteria-5",
    6: "bg-criteria-6/15 border-t-4 border-t-criteria-6",
    7: "bg-criteria-7/15 border-t-4 border-t-criteria-7",
    8: "bg-criteria-8/15 border-t-4 border-t-criteria-8",
};
const TASK_BAR = {
    1: "border-b-2 border-b-criteria-1",
    2: "border-b-2 border-b-criteria-2",
    3: "border-b-2 border-b-criteria-3",
    4: "border-b-2 border-b-criteria-4",
    5: "border-b-2 border-b-criteria-5",
    6: "border-b-2 border-b-criteria-6",
    7: "border-b-2 border-b-criteria-7",
    8: "border-b-2 border-b-criteria-8",
};
const GROUP_LINE = {
    1: "border-l-2 border-l-criteria-1",
    2: "border-l-2 border-l-criteria-2",
    3: "border-l-2 border-l-criteria-3",
    4: "border-l-2 border-l-criteria-4",
    5: "border-l-2 border-l-criteria-5",
    6: "border-l-2 border-l-criteria-6",
    7: "border-l-2 border-l-criteria-7",
    8: "border-l-2 border-l-criteria-8",
};
const QUESTION_TIP = "The student asked about this score. See it on the Final grades tab.";
const ATTENDANCE_KINDS = new Set(["session", "absences", "status"]);
const ARROW_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const MOVE_KEYS = new Set([...ARROW_KEYS, "Home", "End", "PageUp", "PageDown", "Tab"]);

const sameCell = (a, b) => Boolean(a && b) && a.row === b.row && a.column === b.column;
const idOf = ({ row, column }) => `${row}|${column}`;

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

// A heading's ▾ menu. items: [{ label, onSelect, destructive, note }].
function HeaderMenu({ label, items }) {
    if (!items.length) return null;
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        tabIndex={-1}
                        aria-label={label}
                        className="ml-auto shrink-0"
                        onPointerDown={(event) => event.stopPropagation()}
                    />
                }
            >
                <ChevronDownIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <MenuItems items={items} />
        </DropdownMenu>
    );
}

function MenuItems({ items }) {
    return (
        <DropdownMenuContent align="start" className="w-auto">
            <DropdownMenuGroup>
                {items.map((item) =>
                    item.note ? (
                        <DropdownMenuLabel key={item.label} className="max-w-56 font-normal">
                            {item.label}
                        </DropdownMenuLabel>
                    ) : (
                        <DropdownMenuItem
                            key={item.label}
                            variant={item.destructive ? "destructive" : "default"}
                            onClick={item.onSelect}
                        >
                            {item.label}
                        </DropdownMenuItem>
                    ),
                )}
            </DropdownMenuGroup>
        </DropdownMenuContent>
    );
}

// One cell of the grid, at the top level so React keeps it (and the editor in
// it) between renders. grid: what RecordGrid knows (below); as: "td" or "th";
// children: what the cell shows.
// tone: the column's tint; band: a banded row; ownColour: a status colour
// (below passing, Consult, Drop) the overlays leave alone.
function GridCell({
    grid,
    cell,
    as: Tag = "td",
    className,
    tone = null,
    band = false,
    ownColour = false,
    children,
    ...props
}) {
    const {
        layout,
        focus,
        tabStop,
        selected,
        editing,
        errorOf,
        unsaved,
        historyOf,
        hasQuestion,
        labelOf,
    } = grid;
    const id = idOf(cell);
    const isFocus = sameCell(focus, cell);
    const plain = !ownColour && !selected.has(id);
    // Excel's Focus Cell: the chosen cell's row and column.
    const cross =
        plain &&
        Boolean(focus) &&
        !isFocus &&
        (cell.row === focus.row || cell.column === focus.column);
    const kind = cellKind(layout, cell);
    const error = errorOf(cell);
    const isEditing = editing && sameCell(editing.cell, cell);
    return (
        <Tag
            data-cell={id}
            tabIndex={sameCell(tabStop, cell) ? 0 : -1}
            aria-selected={selected.has(id) || isFocus ? true : undefined}
            aria-readonly={kind && !isEditable(layout, cell) ? true : undefined}
            aria-invalid={error ? true : undefined}
            className={cn(
                CELL,
                "relative outline-none",
                tone,
                band && !ownColour && "record-band",
                cross && "shadow-record-cross",
                selected.has(id) && "shadow-record-selected",
                // outline-solid: the outline-none above would cancel the border.
                isFocus && "outline-2 -outline-offset-2 outline-primary outline-solid",
                className,
                error && "bg-warning-soft",
            )}
            {...grid.pointer(cell)}
            {...props}
        >
            {isEditing ? (
                <input
                    autoFocus
                    type={kind === "date" ? "date" : "text"}
                    inputMode={kind === "score" || kind === "items" ? "numeric" : undefined}
                    aria-label={labelOf(cell)}
                    className="absolute inset-0 h-full w-full bg-card px-2 type-small outline-2 -outline-offset-2 outline-primary"
                    value={editing.text}
                    onChange={(event) => grid.onDraft(event.target.value)}
                    onBlur={() => {
                        if (!grid.committing.current) grid.commitAndMove(null);
                    }}
                />
            ) : (
                children
            )}
            {unsaved(cell) && (
                <span
                    aria-hidden="true"
                    className="absolute top-0 right-0 border-t-6 border-l-6 border-t-highlight-text border-l-transparent"
                />
            )}
            {unsaved(cell) && <span className="sr-only"> Unsaved</span>}
            {error && (
                <span
                    aria-hidden="true"
                    className="absolute top-0 left-0 border-t-6 border-r-6 border-t-destructive border-r-transparent"
                />
            )}
            {historyOf(cell) > 0 && (
                <>
                    <span
                        aria-hidden="true"
                        className="absolute right-0 bottom-0 border-b-6 border-l-6 border-b-record-muted-foreground border-l-transparent"
                    />
                    <span className="sr-only"> Has changes</span>
                </>
            )}
            {hasQuestion(cell) && (
                <>
                    <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-0 border-r-6 border-b-6 border-r-transparent border-b-primary"
                    />
                    <span className="sr-only"> Has a question</span>
                </>
            )}
        </Tag>
    );
}

// termLabel: "Prelim". columns: getSheetColumns. layout: getGridLayout.
// rows: [{ entry, values (the computed columns'), attendance ({ absences,
// status }) }] in the order shown. footers: { pass, outcomes }. outcomesNote:
// said in the footer, in the Attainment row's place, without outcomes.
// colors: each criterion's colour number (lib/rules.js getCriterionColors).
// passingGrade:
// the rule's. selection: { anchor, focus } or null. editing: { cell, text,
// mode ("replace" when typing began it, else "edit") } or null. typingIn: the
// cell being typed into, there or in the cell bar, or null. sortBy: the
// sort the rows were last put in, { by, descending }, or null.
// read(cell): a cell's text. labelOf(cell): its name ("Lab 1 for Ana Cruz").
// errorOf(cell), unsaved(cell), historyOf(cell) (how many changes),
// hasQuestion(cell) (its student's question isn't acknowledged), present
// (cell) (a present mark, shown muted). menuItems(cell): its heading's menu.
// addLabel(column): what a + column adds ("Add Lab 2"). groupMenu(group):
// a group heading's menu. on…: what the professor did.
export function RecordGrid({
    termLabel,
    columns,
    layout,
    rows,
    footers,
    colors,
    outcomesNote = null,
    passingGrade,
    selection,
    editing,
    typingIn,
    sortBy,
    read,
    labelOf,
    errorOf,
    unsaved,
    historyOf,
    hasQuestion,
    present,
    menuItems,
    addLabel,
    groupMenu,
    onSelect,
    onStartEdit,
    onDraft,
    onCommit,
    onCancel,
    onAction,
    onPaste,
    onCopy,
}) {
    const tableRef = useRef(null);
    const dragging = useRef(false);
    const committing = useRef(false);
    const tapped = useRef(null);
    const focus = selection?.focus ?? null;
    const block = selection ? blockOf(layout, selection).flat() : [];
    const selected = new Set(block.length > 1 ? block.map(idOf) : []);
    const termIndex = columns.computed.findIndex((column) => column.kind === "term");
    // Each column's colours: its tint, the line on its left (where a
    // criterion's group, the computed block or the attendance block starts)
    // and its criterion's colour number.
    const styleOf = new Map();
    {
        const seenLeaves = new Set();
        const started = new Set();
        for (const column of layout.columns) {
            const leafId = column.source?.leafId;
            const colour = leafId
                ? colors.get(leafId)
                : column.kind === "computed" && column.source.kind === "criterion"
                  ? colors.get(column.source.id)
                  : null;
            const block =
                column.kind === "computed" || column.key === "fold:computed"
                    ? "computed"
                    : ATTENDANCE_KINDS.has(column.kind) || column.key === "add-session"
                      ? "attendance"
                      : null;
            let line = null;
            if (leafId && !seenLeaves.has(leafId)) {
                seenLeaves.add(leafId);
                line = GROUP_LINE[colour] ?? null;
            }
            if (block && !started.has(block)) {
                started.add(block);
                line = "border-l-input";
            }
            const tone =
                block === "computed"
                    ? "bg-muted"
                    : block === "attendance"
                      ? "bg-record-attendance"
                      : null;
            styleOf.set(column.key, { tone, line, colour });
        }
    }
    const styled = (column) => styleOf.get(column.key);
    const firstEditable =
        layout.rows
            .flatMap((row) => layout.columns.map((column) => ({ row, column: column.key })))
            .find((cell) => typeof cell.row === "number" && isEntry(layout, cell)) ??
        layout.rows
            .flatMap((row) => layout.columns.map((column) => ({ row, column: column.key })))
            .find((cell) => cellKind(layout, cell) !== null);
    const tabStop = focus && cellKind(layout, focus) ? focus : firstEditable;

    // The chosen cell takes the keyboard focus, while the sheet has it.
    useEffect(() => {
        const table = tableRef.current;
        if (!table || editing || !focus) return;
        if (!table.contains(document.activeElement) && document.activeElement !== document.body) {
            return;
        }
        const cell = table.querySelector(`[data-cell="${idOf(focus)}"]`);
        if (cell && document.activeElement !== cell) {
            cell.focus({ preventScroll: true });
            // Into view past the frozen rows and names (the scroll padding).
            cell.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        }
    }, [focus, editing]);

    // Copy and paste reach the sheet through the document: Firefox sends them
    // to the page's body, not to the chosen cell (R1, checked in Chromium,
    // Firefox and WebKit).
    useEffect(() => {
        const inSheet = () => tableRef.current?.contains(document.activeElement);
        const paste = (event) => inSheet() && onPaste(event);
        const copy = (event) => inSheet() && onCopy(event);
        document.addEventListener("paste", paste);
        document.addEventListener("copy", copy);
        return () => {
            document.removeEventListener("paste", paste);
            document.removeEventListener("copy", copy);
        };
    }, [onPaste, onCopy]);

    const pageSize = () => {
        const area = tableRef.current?.parentElement;
        const row = tableRef.current?.querySelector("tbody tr");
        if (!area || !row) return 10;
        return Math.max(1, Math.floor(area.clientHeight / row.offsetHeight) - 3);
    };

    function choose(cell, extend = false) {
        onSelect(
            extend && selection
                ? { anchor: selection.anchor, focus: cell }
                : { anchor: cell, focus: cell },
        );
    }

    function commitAndMove(move) {
        committing.current = true;
        onCommit(move);
        committing.current = false;
    }

    function handleKeyDown(event) {
        const at = focus;
        if (!at) return;
        const ctrl = event.ctrlKey || event.metaKey;
        if (editing) {
            const caretMode = editing.mode === "edit";
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                committing.current = true;
                onCancel();
                committing.current = false;
                return;
            }
            if (event.key === "Enter") {
                event.preventDefault();
                commitAndMove(enterFrom(layout, at, { shift: event.shiftKey }));
                return;
            }
            if (event.key === "Tab") {
                event.preventDefault();
                const next = moveFrom(layout, at, "Tab", { shift: event.shiftKey });
                commitAndMove(next?.out ? at : next);
                return;
            }
            const vertical = event.key === "ArrowUp" || event.key === "ArrowDown";
            if (ARROW_KEYS.has(event.key) && (!caretMode || vertical)) {
                event.preventDefault();
                commitAndMove(moveFrom(layout, at, event.key));
            }
            return;
        }
        if (MOVE_KEYS.has(event.key) && !(ctrl && event.key === "Tab")) {
            const next = moveFrom(layout, at, event.key, {
                ctrl,
                shift: event.shiftKey,
                pageSize: pageSize(),
            });
            if (next?.out) return; // Tab leaves the sheet.
            event.preventDefault();
            if (next) choose(next, event.shiftKey && event.key !== "Tab");
            return;
        }
        const kind = cellKind(layout, at);
        if (event.key === "Enter" || event.key === "F2") {
            event.preventDefault();
            if (kind === "add") onAction("add", at);
            else if (kind === "folded") onAction("unfold", at);
            else if (isEditable(layout, at)) onStartEdit(at, read(at), "edit");
            else if (event.key === "Enter")
                choose(enterFrom(layout, at, { shift: event.shiftKey }));
            return;
        }
        if (
            event.key === " " &&
            !ctrl &&
            !event.shiftKey &&
            (kind === "add" || kind === "folded")
        ) {
            event.preventDefault();
            onAction(kind === "add" ? "add" : "unfold", at);
            return;
        }
        if (event.key === "Delete" || event.key === "Backspace") {
            event.preventDefault();
            onAction("clear", at);
            return;
        }
        if (event.key === " " && event.shiftKey) {
            event.preventDefault();
            onAction("selectRow", at);
            return;
        }
        if (event.key === " " && ctrl) {
            event.preventDefault();
            onAction("selectColumn", at);
            return;
        }
        if (ctrl && !event.altKey) {
            const key = event.key.toLowerCase();
            const actions = { a: "selectAll", d: "fillDown", r: "fillRight" };
            if (actions[key]) {
                event.preventDefault();
                onAction(actions[key], at);
            }
            return;
        }
        if (event.altKey && event.key === "ArrowDown") {
            event.preventDefault();
            tableRef.current
                ?.querySelector(`[data-cell="${idOf(at)}"] button[aria-haspopup]`)
                ?.click();
            return;
        }
        if (event.key.length === 1 && !event.altKey) {
            if (isEditable(layout, at)) {
                event.preventDefault();
                onStartEdit(at, event.key, "replace");
            } else onAction("readonly", at);
        }
    }

    // A tap chooses as it begins, and the bars above can grow with that (a
    // longer place, the reason field), so the sheet moves and the browser ends
    // the tap on another cell or its menu: only the tapped cell counts.
    const tap = {
        onPointerDownCapture: (event) => {
            tapped.current =
                event.pointerType === "touch" && !event.target.closest("button")
                    ? (event.target.closest("[data-cell]")?.dataset.cell ?? null)
                    : null;
        },
        onPointerCancel: () => {
            tapped.current = null;
        },
        onMouseDownCapture: (event) => {
            if (!strayed(event)) return;
            event.preventDefault();
            tableRef.current
                .querySelector(`[data-cell="${tapped.current}"]`)
                ?.focus({ preventScroll: true });
        },
        onClickCapture: (event) => {
            strayed(event);
            tapped.current = null;
        },
    };
    function strayed(event) {
        const at = event.target.closest("[data-cell]")?.dataset.cell;
        if (!tapped.current || at === tapped.current) return false;
        event.stopPropagation();
        return true;
    }

    // Pointer: a press chooses (Shift extends), dragging selects a block, a
    // task's title selects its column and a name its row; a double-click edits.
    const pointer = (cell) => ({
        onPointerDown: (event) => {
            if (event.button !== 0) return;
            // On a touch screen, tapping the chosen cell again edits it in the
            // cell bar, above the keyboard.
            if (
                event.pointerType === "touch" &&
                sameCell(focus, cell) &&
                isEditable(layout, cell)
            ) {
                // No emulated mouse events after the tap, which would take the
                // focus back from the cell bar.
                event.preventDefault();
                onAction("editInBar", cell);
                return;
            }
            if (typingIn && !sameCell(typingIn, cell)) commitAndMove(null);
            const kind = cellKind(layout, cell);
            if (event.shiftKey && selection) {
                choose(cell, true);
                return;
            }
            if (kind === "add") {
                choose(cell);
                onAction("add", cell);
                return;
            }
            if (kind === "folded") {
                choose(cell);
                onAction("unfold", cell);
                return;
            }
            if (kind === "title" && cell.column.startsWith("task:")) onAction("selectColumn", cell);
            else if (kind === "name") onAction("selectRow", cell);
            else choose(cell);
            dragging.current =
                event.pointerType === "mouse" ? { x: event.clientX, y: event.clientY } : false;
        },
        // Dragging selects a block, but only when the mouse itself moves: a
        // click that scrolls its cell into view slides other cells under it.
        onPointerEnter: (event) => {
            const start = dragging.current;
            if (!start || !selection) return;
            if (event.clientX === start.x && event.clientY === start.y) return;
            choose(cell, true);
        },
        onPointerUp: () => {
            dragging.current = false;
        },
        onDoubleClick: () => {
            if (isEditable(layout, cell)) onStartEdit(cell, read(cell), "edit");
        },
        // Tabbing into the sheet chooses the cell it lands on. A click has
        // already chosen (and may have moved the choice, as the + column does),
        // so the browser's own focus goes back to the chosen cell.
        onFocus: (event) => {
            if (event.target !== event.currentTarget || sameCell(focus, cell)) return;
            if (!focus) {
                choose(cell);
                return;
            }
            const table = event.currentTarget.closest("table");
            requestAnimationFrame(() =>
                table?.querySelector(`[data-cell="${idOf(focus)}"]`)?.focus(),
            );
        },
    });

    const grid = {
        layout,
        focus,
        tabStop,
        selected,
        editing,
        errorOf,
        unsaved,
        historyOf,
        hasQuestion,
        labelOf,
        pointer,
        onDraft,
        commitAndMove,
        committing,
    };

    // A cell's text with a tooltip: why it was refused, or that its student
    // asked about it. A cell without a score still has room to point at.
    const withTip = (cell, content) => {
        const tip = errorOf(cell) || (hasQuestion(cell) && QUESTION_TIP);
        if (!tip) return content;
        return (
            <Tooltip>
                <TooltipTrigger render={<span className="block min-h-5 truncate" />}>
                    {content}
                </TooltipTrigger>
                <TooltipContent>{tip}</TooltipContent>
            </Tooltip>
        );
    };

    const headingCell = (row, column) => {
        const cell = { row, column: column.key };
        const kind = cellKind(layout, cell);
        if (!kind) {
            return (
                <th
                    key={column.key}
                    className={cn(CELL, styled(column).tone ?? "bg-card", styled(column).line)}
                />
            );
        }
        if (column.kind === "name") {
            return (
                <GridCell
                    grid={grid}
                    key={column.key}
                    cell={cell}
                    as="th"
                    scope="row"
                    className={cn(NAME, "z-30 bg-muted font-semibold")}
                >
                    <span className="flex items-center gap-1">
                        {row === "title" ? "Task" : "Number of items"}
                        {row === "title" && (
                            <HeaderMenu label="Sorting by name" items={menuItems(cell)} />
                        )}
                    </span>
                </GridCell>
            );
        }
        if (kind === "add") {
            return (
                <GridCell
                    grid={grid}
                    key={column.key}
                    cell={cell}
                    as="th"
                    scope="col"
                    aria-label={addLabel(column)}
                    title={addLabel(column)}
                    className={cn(
                        "w-8 min-w-8 cursor-pointer bg-secondary px-0 text-center",
                        styled(column).line,
                    )}
                >
                    <PlusIcon aria-hidden="true" className="mx-auto size-4" />
                </GridCell>
            );
        }
        if (kind === "folded") {
            const name = column.source?.leafName ?? "computed";
            return (
                <GridCell
                    grid={grid}
                    key={column.key}
                    cell={cell}
                    as="th"
                    scope="col"
                    aria-label={`Show the ${name} columns`}
                    className={cn(
                        "w-10 min-w-10 cursor-pointer bg-muted px-0 text-center",
                        styled(column).line,
                    )}
                >
                    <span aria-hidden="true">…</span>
                </GridCell>
            );
        }
        const text = read(cell);
        const deleted = column.deleted && row === "title";
        const menu = row === "title" ? menuItems(cell) : [];
        return (
            <GridCell
                grid={grid}
                key={column.key}
                cell={cell}
                as="th"
                scope="col"
                aria-sort={
                    row === "title" &&
                    sortBy &&
                    column.source?.kind === "term" &&
                    sortBy.by === "grade"
                        ? sortBy.descending
                            ? "descending"
                            : "ascending"
                        : row === "title" &&
                            sortBy &&
                            column.kind === "absences" &&
                            sortBy.by === "absences"
                          ? sortBy.descending
                              ? "descending"
                              : "ascending"
                          : undefined
                }
                tone={styled(column).tone ?? "bg-card"}
                className={cn(
                    "max-w-32 font-semibold",
                    row === "items" && "font-normal",
                    column.kind === "task" && "w-20 min-w-20",
                    row === "title" && column.kind === "task" && TASK_BAR[styled(column).colour],
                    styled(column).line,
                    deleted && "text-record-muted-foreground line-through",
                )}
            >
                <span className="flex items-center gap-1">
                    <span className="truncate" title={text}>
                        {withTip(cell, text)}
                    </span>
                    {deleted && <span className="sr-only"> (deleted when you save)</span>}
                    {menu.length > 0 && <HeaderMenu label={`Menu for ${text}`} items={menu} />}
                </span>
            </GridCell>
        );
    };

    const groupRows = columns.groupRows.map((cells, level) => (
        <tr key={`group-${level}`}>
            {level === 0 && (
                <th
                    scope="col"
                    rowSpan={columns.depth}
                    aria-sort={
                        sortBy?.by === "name"
                            ? sortBy.descending
                                ? "descending"
                                : "ascending"
                            : undefined
                    }
                    className={cn(CELL, NAME, "z-30 bg-muted font-semibold")}
                >
                    Student
                </th>
            )}
            {cells.map((group) => (
                <th
                    key={group.id}
                    scope="colgroup"
                    colSpan={group.colSpan}
                    rowSpan={group.rowSpan}
                    className={cn(
                        CELL,
                        "bg-card font-semibold",
                        GROUP_TONE[colors.get(group.id)],
                        group.collapsed && "px-0",
                    )}
                >
                    <span className="flex items-center gap-1">
                        <span className="truncate">{group.collapsed ? "" : group.name}</span>
                        <HeaderMenu
                            label={`Menu for the ${group.name} columns`}
                            items={groupMenu(group)}
                        />
                    </span>
                </th>
            ))}
            {level === 0 && (
                <th
                    scope="colgroup"
                    rowSpan={columns.depth}
                    colSpan={columns.computedCollapsed ? 1 : columns.computed.length}
                    className={cn(
                        CELL,
                        "border-l-input bg-muted font-semibold",
                        columns.computedCollapsed && "px-0",
                    )}
                >
                    <span className="flex items-center gap-1">
                        <span className="truncate">
                            {columns.computedCollapsed ? "" : "Computed"}
                        </span>
                        <HeaderMenu
                            label="Menu for the computed columns"
                            items={groupMenu({
                                id: "computed",
                                name: "computed",
                                collapsed: columns.computedCollapsed,
                            })}
                        />
                    </span>
                </th>
            )}
            {level === 0 && layout.columns.some((column) => column.kind === "absences") && (
                <th
                    scope="colgroup"
                    rowSpan={columns.depth}
                    colSpan={
                        layout.columns.filter(
                            (column) =>
                                ["session", "absences", "status"].includes(column.kind) ||
                                column.key === "add-session",
                        ).length
                    }
                    className={cn(CELL, "border-l-input bg-record-attendance font-semibold")}
                >
                    Attendance
                </th>
            )}
        </tr>
    ));

    const headerRows = layout.rows
        .filter((row) => row === "items" || row === "title")
        .map((row) => (
            <tr key={row}>{layout.columns.map((column) => headingCell(row, column))}</tr>
        ));

    const studentRow = ({ entry, values, attendance }, index) => {
        const band = index % 2 === 1;
        const termGrade = values[termIndex];
        const below = termGrade !== null && termGrade !== undefined && termGrade < passingGrade;
        return (
            <tr key={entry.id}>
                {layout.columns.map((column) => {
                    const cell = { row: entry.id, column: column.key };
                    const kind = cellKind(layout, cell);
                    if (column.kind === "name") {
                        return (
                            <GridCell
                                grid={grid}
                                key="name"
                                cell={cell}
                                as="th"
                                scope="row"
                                title={entry.name}
                                tone="bg-card"
                                band={band}
                                className={cn(NAME, "font-normal")}
                            >
                                {entry.name}
                            </GridCell>
                        );
                    }
                    if (!kind) {
                        return (
                            <td
                                key={column.key}
                                className={cn(
                                    CELL,
                                    column.kind === "add"
                                        ? "w-8 min-w-8 bg-secondary px-0"
                                        : "w-10 min-w-10 bg-muted px-0",
                                    styled(column).line,
                                )}
                            />
                        );
                    }
                    if (column.kind === "computed") {
                        const value = values[column.index];
                        const isBelow = column.index === termIndex && below;
                        return (
                            <GridCell
                                grid={grid}
                                key={column.key}
                                cell={cell}
                                tone="bg-muted"
                                band={band}
                                ownColour={isBelow}
                                className={cn(
                                    "text-right tabular-nums",
                                    styled(column).line,
                                    isBelow && "bg-warning-soft font-semibold",
                                )}
                            >
                                {formatSheetNumber(value)}
                                {isBelow && <span className="sr-only"> Below passing</span>}
                            </GridCell>
                        );
                    }
                    if (column.kind === "absences") {
                        return (
                            <GridCell
                                grid={grid}
                                key="absences"
                                cell={cell}
                                tone="bg-record-attendance"
                                band={band}
                                className={cn("text-right tabular-nums", styled(column).line)}
                            >
                                {formatSheetNumber(attendance.absences)}
                            </GridCell>
                        );
                    }
                    if (column.kind === "status") {
                        return (
                            <GridCell
                                grid={grid}
                                key="status"
                                cell={cell}
                                tone="bg-record-attendance"
                                band={band}
                                ownColour={Boolean(STATUS_STYLES[attendance.status])}
                                className={STATUS_STYLES[attendance.status]}
                            >
                                {attendance.status}
                            </GridCell>
                        );
                    }
                    return (
                        <GridCell
                            grid={grid}
                            key={column.key}
                            cell={cell}
                            tone={styled(column).tone ?? "bg-card"}
                            band={band}
                            className={cn(
                                "text-center tabular-nums",
                                styled(column).line,
                                (kind === "locked" || present(cell)) &&
                                    "text-record-muted-foreground",
                                kind === "locked" && "line-through",
                            )}
                        >
                            {withTip(cell, read(cell))}
                        </GridCell>
                    );
                })}
            </tr>
        );
    };

    const footerRows = layout.rows.filter((row) => FOOTER_LABELS[row]);

    return (
        <table
            ref={tableRef}
            role="grid"
            aria-label={`${termLabel} sheet`}
            aria-multiselectable="true"
            className="border-separate border-spacing-0 type-small select-none"
            onKeyDown={handleKeyDown}
            {...tap}
        >
            <thead className="sticky top-0 z-20">
                {groupRows}
                {headerRows}
            </thead>
            <tbody>
                {rows.length === 0 && (
                    <tr>
                        <td
                            colSpan={layout.columns.length}
                            className="px-3 py-4 text-muted-foreground"
                        >
                            Students show here once they join the class.
                        </td>
                    </tr>
                )}
                {rows.map(studentRow)}
            </tbody>
            {footerRows.length > 0 && (
                <tfoot>
                    <tr>
                        <th
                            scope="row"
                            className={cn(CELL, NAME, "border-t-2 bg-card font-semibold")}
                        >
                            Official grades only.
                        </th>
                        <td
                            colSpan={layout.columns.length - 1}
                            className="border-t-2 border-border"
                        />
                    </tr>
                    {footerRows.map((row) => (
                        <tr key={row}>
                            {layout.columns.map((column) => {
                                const cell = { row, column: column.key };
                                if (column.kind === "name") {
                                    return (
                                        <GridCell
                                            grid={grid}
                                            key="name"
                                            cell={cell}
                                            as="th"
                                            scope="row"
                                            className={cn(NAME, "bg-card font-semibold")}
                                        >
                                            {FOOTER_LABELS[row]}
                                        </GridCell>
                                    );
                                }
                                if (!cellKind(layout, cell)) {
                                    return (
                                        <td key={column.key} className="border-b border-border" />
                                    );
                                }
                                return (
                                    <GridCell
                                        grid={grid}
                                        key={column.key}
                                        cell={cell}
                                        tone="bg-muted"
                                        className={cn("text-right", styled(column).line)}
                                    >
                                        {footerText(row, column.source, footers)}
                                    </GridCell>
                                );
                            })}
                        </tr>
                    ))}
                    {outcomesNote && (
                        <tr>
                            <td
                                colSpan={layout.columns.length}
                                className={cn(CELL, "text-muted-foreground")}
                            >
                                {outcomesNote}
                            </td>
                        </tr>
                    )}
                </tfoot>
            )}
        </table>
    );
}
