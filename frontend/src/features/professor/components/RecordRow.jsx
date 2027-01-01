// One student's row of the class record's sheet (spec/roles/professor.md §5,
// §11): the name, the scores, the computed columns, and with attendance on the
// marks, the absences and the status. It's drawn again only when something it
// shows changes: its student's data, the columns in view, or where the
// selection crosses it.
import { memo } from "react";
import { RecordCell } from "@/features/professor/components/RecordCell";
import { RecordTip } from "@/features/professor/components/RecordTip";
import { cellKind, isEditable } from "@/features/professor/lib/recordGrid";
import {
    CELL,
    COMPUTED_CELL,
    NAME_CELL,
    STATUS_STYLES,
} from "@/features/professor/lib/recordStyles";
import { cn } from "@/lib/utils";

const WORDS = new Set(["name", "status"]);
const isWord = ({ kind, source }) =>
    WORDS.has(kind) || (kind === "computed" && source.kind === "descriptor");

// row: useRecordRows'. parts: the columns to draw and the gaps between them
// (getColumnSegments). rowIndex: its place in the whole sheet, for screen
// readers. chosen: the chosen cell's column, or null when it's in another row;
// tabStop: likewise for the cell Tab reaches. from, to: the selected block's
// first and last column here, or -1. square: the column whose cell here has the
// square that fills when it's dragged, or null. editor: the chosen cell's text box, or
// null. draft: what's being typed for it in the bar, or null.
export const RecordRow = memo(function RecordRow({
    layout,
    row,
    parts,
    rowIndex,
    passingGrade,
    chosen,
    tabStop,
    from,
    to,
    square,
    editor,
    draft,
}) {
    const active = chosen !== null;
    const below = row.grade !== null && row.grade !== undefined && row.grade < passingGrade;

    const drawCell = (index) => {
        const column = layout.columns[index];
        const { key } = column;
        const cell = { row: row.id, column: key };
        const kind = cellKind(layout, cell);
        const plain = active ? "bg-muted" : "bg-card";
        if (!kind) return <td key={key} className={cn(CELL, plain)} />;

        const { text, present, ...info } = row.cells[key];
        const isChosen = chosen === key;
        const isName = kind === "name";
        const isTerm = column.kind === "computed" && column.source.kind === "term";
        const isBelow = isTerm && below;
        return (
            <RecordCell
                key={key}
                as={isName ? "th" : "td"}
                scope={isName ? "row" : undefined}
                title={isName ? row.name : undefined}
                cell={cell}
                index={index}
                readOnly={!isEditable(layout, cell)}
                chosen={isChosen}
                tabStop={tabStop === key}
                selected={index >= from && index <= to}
                withSquare={square === key}
                editor={isChosen ? editor : null}
                className={cn(
                    "truncate font-normal",
                    isWord(column) ? "text-left" : "text-right tabular-nums",
                    isName ? NAME_CELL : kind === "computed" ? COMPUTED_CELL : "bg-card",
                    active && (isName ? "bg-border" : "bg-muted"),
                    isTerm && "font-semibold text-foreground",
                    isBelow && "bg-warning-soft",
                    column.kind === "status" && STATUS_STYLES[text],
                    (kind === "locked" || present) && "text-record-muted-foreground",
                    kind === "locked" && "line-through",
                )}
                {...info}
            >
                <RecordTip error={info.error} question={info.question}>
                    {isChosen && draft !== null ? draft : text}
                </RecordTip>
                {isBelow && <span className="sr-only"> Below passing</span>}
            </RecordCell>
        );
    };

    return (
        <tr aria-rowindex={rowIndex}>
            {parts.map((part) =>
                "index" in part ? (
                    drawCell(part.index)
                ) : (
                    <td key={`gap-${part.from}`} colSpan={part.to - part.from} aria-hidden="true" />
                ),
            )}
        </tr>
    );
});
