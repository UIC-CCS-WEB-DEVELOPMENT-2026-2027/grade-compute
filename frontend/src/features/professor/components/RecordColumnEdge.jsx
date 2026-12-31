// The right edge of a heading in the class record, dragged to change its
// column's width; a double-click fits the column to its name
// (spec/roles/professor.md §11, T-JM-203). For the mouse only: a finger scrolls
// there, and the heading's menu has Fit to name and Reset width.
import { useRef } from "react";

// column: "name", or a task's "task:<id>". onWidth(column, px): it's dragged
// this wide. onFit(column): it was double-clicked.
export function RecordColumnEdge({ column, onWidth, onFit }) {
    const drag = useRef(null); // where it began: { x, width }

    function handlePointerDown(event) {
        // Not a press on the heading, which selects its column.
        event.stopPropagation();
        if (event.button !== 0) return;
        const edge = event.currentTarget;
        // The edge gets the mouse's moves wherever it goes.
        edge.setPointerCapture?.(event.pointerId);
        drag.current = { x: event.clientX, width: edge.closest("th").offsetWidth };
    }

    function stop() {
        drag.current = null;
    }

    return (
        <span
            data-column-edge
            aria-hidden="true"
            title="Drag to change the width"
            className="absolute inset-y-0 right-0 z-10 w-1.5 cursor-col-resize hover:bg-primary active:bg-primary pointer-coarse:hidden"
            onPointerDown={handlePointerDown}
            // The chosen cell, or the one being typed in, keeps the focus.
            onMouseDown={(event) => event.preventDefault()}
            onPointerMove={(event) => {
                if (!drag.current) return;
                onWidth(column, drag.current.width + event.clientX - drag.current.x);
            }}
            onPointerUp={stop}
            onPointerCancel={stop}
            onDoubleClick={(event) => {
                // Not a double-click on the heading, which edits it.
                event.stopPropagation();
                onFit(column);
            }}
        />
    );
}
