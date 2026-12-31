import { RecordCellEditor } from "@/features/professor/components/RecordCellEditor";
import { cellId } from "@/features/professor/lib/recordGrid";
import { CELL } from "@/features/professor/lib/recordStyles";
import { cn } from "@/lib/utils";

const CORNER = "absolute size-0 border-transparent";

// One cell of the class record's sheet, with its marks (unsaved, refused, has
// changes, has a question) and, while it's edited, its text box.
// as: "td" or "th". cell: { row, column }. index: its column's place in the
// whole sheet, from 0. chosen: it's the chosen cell; selected: it's in the
// selected block; tabStop: Tab reaches it. withSquare: it has the square that
// fills when it's dragged (T-JM-202). editor: the text box's props
// (RecordCellEditor), or null. error, unsaved, changes, question: as
// lib/recordCells.js gives them. children: what it shows.
export function RecordCell({
    as: Tag = "td",
    cell,
    index,
    readOnly = false,
    chosen = false,
    selected = false,
    tabStop = false,
    withSquare = false,
    editor = null,
    error = "",
    unsaved = false,
    changes = 0,
    question = false,
    className,
    children,
    ...props
}) {
    return (
        <Tag
            data-cell={cellId(cell)}
            aria-colindex={index + 1}
            tabIndex={tabStop ? 0 : -1}
            aria-selected={selected || chosen ? true : undefined}
            aria-readonly={readOnly ? true : undefined}
            aria-invalid={error ? true : undefined}
            className={cn(
                CELL,
                "relative outline-none",
                className,
                error && "bg-warning-soft",
                selected && "shadow-record-selected",
                // outline-solid: the outline-none above would cancel the border.
                chosen && "outline-2 -outline-offset-2 outline-primary outline-solid",
            )}
            {...props}
        >
            {editor ? <RecordCellEditor {...editor} /> : children}
            {unsaved && (
                <>
                    <span
                        aria-hidden="true"
                        className={cn(
                            CORNER,
                            "top-0 right-0 border-t-6 border-l-6 border-t-highlight-text",
                        )}
                    />
                    <span className="sr-only"> Unsaved</span>
                </>
            )}
            {error && (
                <span
                    aria-hidden="true"
                    className={cn(
                        CORNER,
                        "top-0 left-0 border-t-6 border-r-6 border-t-destructive",
                    )}
                />
            )}
            {changes > 0 && (
                <>
                    <span
                        aria-hidden="true"
                        className={cn(
                            CORNER,
                            "right-0 bottom-0 border-b-6 border-l-6 border-b-record-muted-foreground",
                        )}
                    />
                    <span className="sr-only"> Has changes</span>
                </>
            )}
            {question && (
                <>
                    <span
                        aria-hidden="true"
                        className={cn(
                            CORNER,
                            "bottom-0 left-0 border-r-6 border-b-6 border-b-primary",
                        )}
                    />
                    <span className="sr-only"> Has a question</span>
                </>
            )}
            {withSquare && (
                // For the mouse only: Ctrl+D and Ctrl+R fill from the keyboard.
                <span
                    data-fill-corner
                    aria-hidden="true"
                    title="Drag to fill"
                    className="absolute right-0 bottom-0 flex size-3 cursor-crosshair items-end justify-end pointer-coarse:hidden"
                >
                    <span className="size-2 border-t border-l border-card bg-primary" />
                </span>
            )}
        </Tag>
    );
}
