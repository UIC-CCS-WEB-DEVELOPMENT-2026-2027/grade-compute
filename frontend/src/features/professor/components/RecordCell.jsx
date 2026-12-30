import { RecordCellEditor } from "@/features/professor/components/RecordCellEditor";
import { cellId, cellKind, isEditable, sameCell } from "@/features/professor/lib/recordGrid";
import { CELL } from "@/features/professor/lib/recordStyles";
import { cn } from "@/lib/utils";

// One cell of the class record's sheet, with its marks (unsaved, refused, has
// changes, has a question) and, while it's edited, its text box. grid: what
// RecordGrid knows; as: "td" or "th"; children: what the cell shows.
// tone: the column's tint; band: a banded row; ownColour: a status colour
// (below passing, Consult, Drop) the overlays leave alone.
export function RecordCell({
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
    const id = cellId(cell);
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
                <RecordCellEditor
                    kind={kind}
                    label={labelOf(cell)}
                    text={editing.text}
                    onDraft={grid.onDraft}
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
