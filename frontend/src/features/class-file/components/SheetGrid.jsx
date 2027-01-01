// A sheet of a class record file, as it is in the file, to point at things in
// (Show where things are, spec/roles/professor.md §12). What is known is marked
// in colour and in words, on the letters and the row numbers. Only the cells in
// view are drawn. Arrow keys move the chosen cell; Enter, Space or a click
// answers with it.
import { useEffect, useMemo, useRef } from "react";
import { getColumnWidths, getRowCells, moveInSheet } from "@/features/class-file/lib/sheetColumns";
import { useRecordWindow } from "@/hooks/useRecordWindow";
import { getColumnSegments, getSegments } from "@/lib/recordWindow";
import { columnName } from "@/lib/spreadsheet/cells";
import { viewSheet } from "@/lib/spreadsheet/viewSheet";
import { cn } from "@/lib/utils";

const CELL = "h-record-row truncate border-r border-b border-border px-2 type-small";
const HEADING = "cursor-pointer bg-muted font-semibold text-muted-foreground";
// What is marked, by the answer it belongs to.
const TINTS = {
    nameColumns: "bg-secondary text-foreground",
    firstRow: "bg-secondary text-foreground",
    lastRow: "bg-secondary text-foreground",
    itemsRow: "bg-warning-soft text-foreground",
    taskColumns: "bg-highlight-soft text-foreground",
    gradeColumns: "bg-success/15 text-foreground",
};
const ASKED = "bg-primary text-primary-foreground";

const drawGap = (part, rest) => (
    <td key={`gap-${part.from}`} colSpan={part.to - part.from} aria-hidden="true" {...rest} />
);

// sheet: a sheet of the workbook. shown: what is known (useSheetQuestions).
// marks: getMarks. asked: the question's name, whose marks stand out. cell: the
// chosen cell, moved with onMove(cell). onChoose({ row, column }, { isRange }),
// with null for the one a letter or a row number doesn't say. label: the grid's
// name.
export function SheetGrid({ sheet, shown, marks, asked, cell: active, onMove, onChoose, label }) {
    const table = useRef(null);
    const view = useMemo(() => viewSheet(sheet), [sheet]);
    const widths = useMemo(() => getColumnWidths(view), [view]);
    const inView = useRecordWindow(table, { rowCount: sheet.lastRow, columns: sheet, widths });
    const total = sheet.lastColumn + 1;
    const columns = getColumnSegments(inView, total, active.column);
    const rows = getSegments(inView.firstRow, inView.lastRow, sheet.lastRow, active.row - 1);

    // Each question starts at the top, where the headings are.
    useEffect(() => {
        table.current.parentElement.scrollTop = 0;
    }, [asked]);

    // The chosen cell stays in view, and keeps the focus while the sheet has it.
    useEffect(() => {
        const cell = table.current.querySelector("[data-active]");
        cell.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        if (table.current.contains(document.activeElement)) cell.focus({ preventScroll: true });
    }, [active]);

    function handleKey(event) {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onChoose(active, { isRange: event.shiftKey });
            return;
        }
        const next = moveInSheet(view, active, event.key, {
            ctrl: event.ctrlKey || event.metaKey,
            pageSize: Math.max(1, inView.lastRow - inView.firstRow - 8),
        });
        if (!next) return;
        event.preventDefault();
        onMove(next);
    }

    function handleClick(event) {
        const place = event.target.closest("[data-at]")?.dataset.at;
        if (!place) return;
        const [row, column] = place.split(":").map((at) => Number(at) || null);
        onMove({ row: row ?? active.row, column: column ?? active.column });
        onChoose({ row, column }, { isRange: event.shiftKey });
    }

    const getTint = (row, column) => {
        const name = marks.columns.get(column)?.name;
        if (row >= shown.firstRow && row <= shown.lastRow) return TINTS[name];
        return row === shown.itemsRow && name === "taskColumns" && TINTS.itemsRow;
    };
    const getHeadingTint = (mark) => mark && (mark.name === asked ? ASKED : TINTS[mark.name]);

    return (
        <div className="min-h-60 flex-1 scroll-pt-16 scroll-pl-24 overflow-auto rounded-lg border border-border bg-card tap:scroll-pt-22">
            <table
                ref={table}
                role="grid"
                aria-label={label}
                aria-rowcount={sheet.lastRow + 1}
                aria-colcount={total}
                className="w-0 min-w-full table-fixed border-separate border-spacing-0"
                onKeyDown={handleKey}
                onClick={handleClick}
            >
                <colgroup>
                    <col className="w-24" />
                    {widths.map((width, index) => (
                        <col key={index} className={width} />
                    ))}
                </colgroup>
                <thead className="sticky top-0 z-20">
                    <tr aria-rowindex={1}>
                        {columns.map((part) => {
                            if (!("index" in part)) return drawGap(part);
                            const column = part.index;
                            const mark = marks.columns.get(column);
                            return column === 0 ? (
                                <td
                                    key={column}
                                    rowSpan={2}
                                    className={cn(CELL, "sticky left-0 z-20 bg-muted")}
                                />
                            ) : (
                                <th
                                    key={column}
                                    scope="col"
                                    aria-colindex={column + 1}
                                    data-at={`0:${column}`}
                                    className={cn(CELL, HEADING, getHeadingTint(mark))}
                                >
                                    {columnName(column)}
                                    {mark && <span className="sr-only">, {mark.word}</span>}
                                </th>
                            );
                        })}
                    </tr>
                    <tr aria-hidden="true">
                        {columns.map((part) => {
                            if (!("index" in part)) return drawGap(part);
                            const mark = marks.columns.get(part.index);
                            return (
                                part.index > 0 && (
                                    <td
                                        key={part.index}
                                        data-at={`0:${part.index}`}
                                        className={cn(
                                            CELL,
                                            HEADING,
                                            "text-center",
                                            getHeadingTint(mark),
                                        )}
                                    >
                                        {mark?.word}
                                    </td>
                                )
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((part) => {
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
                        const row = part.index + 1;
                        const mark = marks.rows.get(row);
                        return (
                            <tr key={row} aria-rowindex={row + 1}>
                                <th
                                    scope="row"
                                    data-at={`${row}:0`}
                                    className={cn(
                                        CELL,
                                        HEADING,
                                        "sticky left-0 z-10 text-left",
                                        getHeadingTint(mark),
                                    )}
                                >
                                    {row} {mark?.word}
                                    {mark?.more && <span className="sr-only">{mark.more}</span>}
                                </th>
                                {getRowCells(view, row, columns).map((item) => {
                                    if (!("column" in item)) return drawGap(item);
                                    const { column, span, text } = item;
                                    const isActive =
                                        row === active.row &&
                                        active.column >= column &&
                                        active.column < column + span;
                                    return (
                                        <td
                                            key={column}
                                            role="gridcell"
                                            colSpan={span}
                                            aria-colindex={column + 1}
                                            data-at={`${row}:${column}`}
                                            data-active={isActive || undefined}
                                            tabIndex={isActive ? 0 : -1}
                                            className={cn(
                                                CELL,
                                                "cursor-pointer text-foreground outline-none hover:bg-accent",
                                                getTint(row, column),
                                                isActive && "ring-2 ring-primary ring-inset",
                                            )}
                                        >
                                            {text}
                                        </td>
                                    );
                                })}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
