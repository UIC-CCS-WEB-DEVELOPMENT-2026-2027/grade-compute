// One term's sheet of the class record as a spreadsheet grid
// (spec/roles/professor.md §5, §10, §11; T-JM-96, T-JM-200): the W3C ARIA grid
// pattern with a roving tabindex, where a cell is chosen first and edited
// second, and only the cell being edited is a text box. Rows: the group rows,
// the Number of items and task rows, a row per student, and the footer rows.
// Columns: the names, the raw scores with a + column after each criterion's
// tasks, the computed columns (read only), and with attendance on the term's
// sessions, a + column, Absences and Status.
//
// Only the rows and columns in view and a few beyond them are drawn, with gaps
// that keep the sheet's size, and the chosen cell wherever it is, so the keys
// never lose their place. Screen readers hear each cell's place in the whole
// sheet.
//
// The grid moves the chosen cell (lib/recordGrid.js) and reports everything
// else to ClassRecord, which keeps the selection, the cell being edited and
// the unsaved changes.
import { useEffect, useMemo, useRef, useState } from "react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    createDropdownMenuHandle,
} from "@/components/ui/dropdown-menu";
import { RecordFooter } from "@/features/professor/components/RecordFooter";
import { RecordHeadings } from "@/features/professor/components/RecordHeadings";
import { RecordRow } from "@/features/professor/components/RecordRow";
import { useRecordWindow } from "@/features/professor/hooks/useRecordWindow";
import { useSheetDrag } from "@/features/professor/hooks/useSheetDrag";
import {
    FOOTER_ROWS,
    boundsOf,
    canFillFrom,
    cellId,
    cellKind,
    enterFrom,
    fillTo,
    firstCell,
    isEditable,
    isEntry,
    moveFrom,
    parseCellId,
    sameCell,
} from "@/features/professor/lib/recordGrid";
import { getColumnWidth } from "@/features/professor/lib/recordStyles";
import { getColumnSegments, getSegments } from "@/features/professor/lib/recordWindow";

const ARROW_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const MOVE_KEYS = new Set([...ARROW_KEYS, "Home", "End", "PageUp", "PageDown", "Tab"]);

// The cell a pointer or focus event is on, or null.
function cellOf(target) {
    const found = target.closest?.("[data-cell]");
    return found ? parseCellId(found.dataset.cell) : null;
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

// termLabel: "Prelim". columns: getSheetColumns. layout: getGridLayout. rows:
// useRecordRows', in the order shown. headings: getHeadingCells. footers:
// { pass, outcomes }. outcomesNote: said in the footer, in the Attainment row's
// place, without outcomes. colors: each criterion's colour number (lib/rules.js
// getCriterionColors). passingGrade: the rule's. selection: { anchor, focus }
// or null. editing: { cell, text, mode ("replace" when typing began it, else
// "edit"), label (the cell's name) } or null. draft: what's being typed for the
// chosen cell in the bar, or null. typingIn: the cell being typed into, there
// or in the bar, or null. corner: null, or while the bar is hidden what
// stands beside "Student" (RecordCorner): "toggle", or "save" with Save too
// ("tightSave" when the names are too narrow for all three).
// sortBy: the sort the rows were last put in, { by, descending }, or null.
// read(cell): a cell's text. menuItems(cell) and groupMenu(group): a heading's
// menu, [{ label, onSelect, destructive, note }]. follow: the chosen cell comes
// into view while the focus is outside the sheet (Find a student). on…: what the
// professor did; onFill(cell): the selection's square was dragged to a cell.
// widths: the changed columns' (useColumnWidths; the names' is set around the
// sheet). onWidth, onFit: a heading's edge was used (RecordColumnEdge).
export function RecordGrid({
    termLabel,
    columns,
    layout,
    rows,
    headings,
    footers,
    colors,
    outcomesNote = null,
    passingGrade,
    selection,
    editing,
    draft = null,
    typingIn,
    corner = null,
    follow = false,
    sortBy,
    widths,
    read,
    menuItems,
    groupMenu,
    onSelect,
    onStartEdit,
    onDraft,
    onCommit,
    onCancel,
    onAction,
    onPaste,
    onCopy,
    onCut,
    onFill,
    onWidth,
    onFit,
}) {
    const tableRef = useRef(null);
    const isTouched = useRef(false); // the last press was a tap
    const committing = useRef(false);
    const tapped = useRef(null);
    const [menu] = useState(createDropdownMenuHandle);
    const [fillCell, setFillCell] = useState(null); // where the square is dragged to
    const focus = selection?.focus ?? null;
    const first = useMemo(() => firstCell(layout), [layout]);
    const tabStop = focus ?? first;

    // What to draw: the rows and columns in view, and always the cell Tab
    // reaches (the chosen one).
    const shown = useRecordWindow(tableRef, {
        rowCount: rows.length,
        columns: layout.columns,
        widths,
    });
    const total = layout.columns.length;
    const tabColumn = layout.columnAt.get(tabStop.column);
    const isTabColumnShown = tabColumn >= shown.firstColumn && tabColumn <= shown.lastColumn;
    const extraColumn = isTabColumnShown ? -1 : tabColumn;
    const lastColumn = Math.min(shown.lastColumn, total - 1);
    const parts = useMemo(
        () => getColumnSegments({ firstColumn: shown.firstColumn, lastColumn }, total, extraColumn),
        [shown.firstColumn, lastColumn, total, extraColumn],
    );
    const firstStudent = layout.rows.findIndex((row) => typeof row === "number");
    const tabRow =
        typeof tabStop.row === "number" ? layout.rowAt.get(tabStop.row) - firstStudent : -1;
    const lastRow = Math.min(shown.lastRow, rows.length - 1);
    const rowParts = getSegments(shown.firstRow, lastRow, rows.length, tabRow);
    // Rows of the page above the sheet's own: the groups'.
    const above = columns.depth;

    // The selected block, when it's more than the chosen cell; while the square
    // is dragged, with what it would fill.
    const bounds = useMemo(() => {
        const block =
            selection && fillCell
                ? fillTo(layout, selection, fillCell, () => "").selection
                : selection;
        return block && !sameCell(block.anchor, block.focus) ? boundsOf(layout, block) : null;
    }, [layout, selection, fillCell]);
    // The cell with the square: the selection's last one.
    const square = useMemo(() => {
        if (editing || !canFillFrom(layout, selection)) return null;
        const { bottom, right } = boundsOf(layout, selection);
        return { row: layout.rows[bottom], column: layout.columns[right].key };
    }, [layout, selection, editing]);
    const firstFooter = firstStudent + rows.length;
    const isInFooter = focus !== null && FOOTER_ROWS.includes(focus.row);

    const { start: startDrag, isMoving } = useSheetDrag(tableRef, {
        cellOf,
        onReach: (mode, cell) => {
            if (sameCell(mode === "fill" ? fillCell : focus, cell)) return;
            if (mode === "fill") setFillCell(cell);
            else choose(cell, true);
        },
        onDrop: (mode, cell) => {
            setFillCell(null);
            if (mode === "fill" && cell) onFill(cell);
        },
    });

    // The chosen cell takes the keyboard focus, while the sheet has it.
    useEffect(() => {
        const table = tableRef.current;
        if (!table || editing || !focus) return;
        const active = document.activeElement;
        const hasFocus = table.contains(active) || active === document.body;
        const cell = table.querySelector(`[data-cell="${cellId(focus)}"]`);
        if (!cell || cell === active || !(hasFocus || follow)) return;
        if (hasFocus) cell.focus({ preventScroll: true });
        // Into view past the frozen rows and names (the scroll padding). A drag
        // scrolls by itself.
        if (!isMoving()) cell.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    }, [focus, editing, follow, isMoving]);

    // Copy, cut and paste reach the sheet through the document: Firefox sends them
    // to the page's body, not to the chosen cell (R1, checked in Chromium,
    // Firefox and WebKit).
    useEffect(() => {
        const inSheet = () => tableRef.current?.contains(document.activeElement);
        const paste = (event) => inSheet() && onPaste(event);
        const copy = (event) => inSheet() && onCopy(event);
        const cut = (event) => inSheet() && onCut(event);
        document.addEventListener("paste", paste);
        document.addEventListener("copy", copy);
        document.addEventListener("cut", cut);
        return () => {
            document.removeEventListener("paste", paste);
            document.removeEventListener("copy", copy);
            document.removeEventListener("cut", cut);
        };
    }, [onPaste, onCopy, onCut]);

    // The rows a screen holds under the headings, less one that stays in sight.
    const pageSize = () => {
        const table = tableRef.current;
        const rowHeight = table.tHead.lastElementChild.offsetHeight;
        if (!rowHeight) return 10;
        const room = table.parentElement.clientHeight - table.tHead.offsetHeight;
        return Math.max(1, Math.floor(room / rowHeight) - 1);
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
        // Alt+Down opens the heading's menu. A cell without one moves down.
        const menuButton =
            event.altKey &&
            event.key === "ArrowDown" &&
            tableRef.current.querySelector(`[data-cell="${cellId(at)}"] button[aria-haspopup]`);
        if (menuButton) {
            event.preventDefault();
            menuButton.click();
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
            // F2 on a cell that would open if the sheet weren't closed.
            else if (isEntry(layout, at)) onAction("edit", at);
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
    function handlePointerDown(event) {
        const cell = cellOf(event.target);
        isTouched.current = event.pointerType === "touch";
        if (event.button !== 0 || !cell) return;
        if (event.target.closest("[data-fill-corner]")) {
            startDrag(event, "fill");
            return;
        }
        // A press in the text box moves its caret.
        if (editing && sameCell(editing.cell, cell)) return;
        // On a touch screen, tapping the chosen cell again edits it in the
        // bar, above the keyboard.
        if (event.pointerType === "touch" && sameCell(focus, cell) && isEntry(layout, cell)) {
            // No emulated mouse events after the tap, which would take the
            // focus back from the bar.
            event.preventDefault();
            onAction("editInBar", cell);
            return;
        }
        if (typingIn && !sameCell(typingIn, cell)) commitAndMove(null);
        if (event.shiftKey && selection) {
            choose(cell, true);
            return;
        }
        const kind = cellKind(layout, cell);
        if (kind === "add" || kind === "folded") {
            choose(cell);
            onAction(kind === "add" ? "add" : "unfold", cell);
            return;
        }
        if (kind === "title" && cell.column.startsWith("task:")) onAction("selectColumn", cell);
        else if (kind === "name") onAction("selectRow", cell);
        else choose(cell);
        if (event.pointerType === "mouse") startDrag(event, "select");
    }

    function handleDoubleClick(event) {
        // Two quick taps: the second already edits the cell in the bar.
        if (isTouched.current || event.target.closest("[data-fill-corner]")) return;
        const cell = cellOf(event.target);
        if (!cell || !isEntry(layout, cell) || sameCell(editing?.cell, cell)) return;
        if (isEditable(layout, cell)) onStartEdit(cell, read(cell), "edit");
        else onAction("edit", cell);
    }

    // Tabbing into the sheet chooses the cell it lands on. A click has already
    // chosen (and may have moved the choice, as the + column does), so the
    // browser's own focus goes back to the chosen cell.
    function handleFocus(event) {
        if (!event.target.hasAttribute("data-cell")) return;
        const cell = cellOf(event.target);
        if (sameCell(focus, cell)) return;
        if (!focus) {
            choose(cell);
            return;
        }
        requestAnimationFrame(() =>
            tableRef.current?.querySelector(`[data-cell="${cellId(focus)}"]`)?.focus(),
        );
    }

    const editor = editing && {
        kind: cellKind(layout, editing.cell),
        label: editing.label,
        text: editing.text,
        onDraft,
        onBlur: () => {
            if (!committing.current) commitAndMove(null);
        },
    };

    return (
        <>
            <table
                ref={tableRef}
                role="grid"
                aria-label={`${termLabel} sheet`}
                aria-multiselectable="true"
                aria-colcount={total}
                // Every row there is: the groups', the sheet's own, "Official
                // grades only." (or that no one has joined) and the note.
                aria-rowcount={
                    above + layout.rows.length + 1 + (outcomesNote && rows.length ? 1 : 0)
                }
                // Its columns' widths alone decide how wide it is.
                className="w-0 table-fixed border-separate border-spacing-0 type-small select-none"
                onKeyDown={handleKeyDown}
                onPointerDown={handlePointerDown}
                {...tap}
                onDoubleClick={handleDoubleClick}
                onFocus={handleFocus}
            >
                <colgroup>
                    {layout.columns.map((column) => {
                        const width = column.kind === "task" && widths[column.key];
                        return (
                            <col
                                key={column.key}
                                className={
                                    width
                                        ? "w-(--column-width)"
                                        : getColumnWidth(column, columns, footers.outcomes)
                                }
                                style={width ? { "--column-width": `${width}px` } : undefined}
                            />
                        );
                    })}
                </colgroup>
                <RecordHeadings
                    layout={layout}
                    columns={columns}
                    headings={headings}
                    parts={parts}
                    colors={colors}
                    sortBy={sortBy}
                    menu={menu}
                    focus={focus}
                    tabStop={tabStop}
                    bounds={bounds}
                    editor={editor}
                    draft={draft}
                    corner={corner}
                    onWidth={onWidth}
                    onFit={onFit}
                />
                <tbody>
                    {rows.length === 0 && (
                        <tr aria-rowindex={above + layout.rows.length + 1}>
                            <td colSpan={total} className="px-3 py-4 text-muted-foreground">
                                <span className="sticky left-3 w-fit">
                                    Students show here once they join the class.
                                </span>
                            </td>
                        </tr>
                    )}
                    {rowParts.map((part) => {
                        if (!("index" in part)) {
                            return (
                                <tr key={`gap-${part.from}`} aria-hidden="true">
                                    <td
                                        colSpan={total}
                                        className="record-gap p-0"
                                        style={{ "--record-gap": part.to - part.from }}
                                    />
                                </tr>
                            );
                        }
                        const row = rows[part.index];
                        const place = firstStudent + part.index;
                        const isFocused = focus?.row === row.id;
                        const isInBlock =
                            bounds !== null && place >= bounds.top && place <= bounds.bottom;
                        return (
                            <RecordRow
                                key={row.id}
                                layout={layout}
                                row={row}
                                parts={parts}
                                rowIndex={above + place + 1}
                                passingGrade={passingGrade}
                                chosen={isFocused ? focus.column : null}
                                tabStop={tabStop.row === row.id ? tabStop.column : null}
                                from={isInBlock ? bounds.left : -1}
                                to={isInBlock ? bounds.right : -1}
                                square={square?.row === row.id ? square.column : null}
                                editor={isFocused ? editor : null}
                                draft={isFocused ? draft : null}
                            />
                        );
                    })}
                </tbody>
                <RecordFooter
                    layout={layout}
                    footers={footers}
                    note={outcomesNote}
                    parts={parts}
                    rowIndex={above + firstFooter + 1}
                    focus={isInFooter ? focus : null}
                    bounds={bounds !== null && bounds.bottom >= firstFooter ? bounds : null}
                />
            </table>
            <DropdownMenu handle={menu}>
                {({ payload }) =>
                    payload && (
                        <MenuItems
                            items={
                                payload.group ? groupMenu(payload.group) : menuItems(payload.cell)
                            }
                        />
                    )
                }
            </DropdownMenu>
        </>
    );
}
