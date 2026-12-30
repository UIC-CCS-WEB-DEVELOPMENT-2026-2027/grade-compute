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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { RecordFooter } from "@/features/professor/components/RecordFooter";
import { RecordHeadings } from "@/features/professor/components/RecordHeadings";
import { RecordRow } from "@/features/professor/components/RecordRow";
import {
    blockOf,
    cellId,
    cellKind,
    enterFrom,
    isEditable,
    isEntry,
    moveFrom,
    sameCell,
} from "@/features/professor/lib/recordGrid";
import { GROUP_LINE } from "@/features/professor/lib/recordStyles";

const QUESTION_TIP = "The student asked about this score. See it on the Final grades tab.";
const ATTENDANCE_KINDS = new Set(["session", "absences", "status"]);
const ARROW_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const MOVE_KEYS = new Set([...ARROW_KEYS, "Home", "End", "PageUp", "PageDown", "Tab"]);

// termLabel: "Prelim". columns: getSheetColumns. layout: getGridLayout.
// rows: [{ entry, values (the computed columns'), attendance ({ absences,
// status }) }] in the order shown. footers: { pass, outcomes }. outcomesNote:
// said in the footer, in the Attainment row's place, without outcomes.
// colors: each criterion's colour number (lib/rules.js getCriterionColors).
// passingGrade:
// the rule's. selection: { anchor, focus } or null. editing: { cell, text,
// mode ("replace" when typing began it, else "edit") } or null. sortBy: the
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
    const focus = selection?.focus ?? null;
    const block = selection ? blockOf(layout, selection).flat() : [];
    const selected = new Set(block.length > 1 ? block.map(cellId) : []);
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
        const cell = table.querySelector(`[data-cell="${cellId(focus)}"]`);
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
                ?.querySelector(`[data-cell="${cellId(at)}"] button[aria-haspopup]`)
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
            if (editing && !sameCell(editing.cell, cell)) commitAndMove(null);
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
                table?.querySelector(`[data-cell="${cellId(focus)}"]`)?.focus(),
            );
        },
    });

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
        columns,
        colors,
        sortBy,
        styled,
        termIndex,
        passingGrade,
        read,
        present,
        menuItems,
        addLabel,
        groupMenu,
        withTip,
    };

    return (
        <table
            ref={tableRef}
            role="grid"
            aria-label={`${termLabel} sheet`}
            aria-multiselectable="true"
            className="border-separate border-spacing-0 type-small select-none"
            onKeyDown={handleKeyDown}
        >
            <RecordHeadings grid={grid} />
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
                {rows.map((row, index) => (
                    <RecordRow key={row.entry.id} grid={grid} row={row} index={index} />
                ))}
            </tbody>
            <RecordFooter grid={grid} footers={footers} outcomesNote={outcomesNote} />
        </table>
    );
}
