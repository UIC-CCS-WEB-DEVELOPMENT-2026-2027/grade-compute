// Dragging over the class record's sheet with the mouse
// (spec/roles/professor.md §11, T-JM-202), to select a block or to fill: which
// cell the mouse has reached, wherever it goes, and scrolling the sheet while
// it's past the edge.
import { useCallback, useEffect, useRef } from "react";
import { useStableHandlers } from "@/features/professor/hooks/useStableHandlers";
import { dragScrollSpeed, getOvershoot } from "@/features/professor/lib/recordWindow";

const FRAME = 1000 / 60;

// The part of the sheet that moves as it scrolls. The headings and the names
// stay over it, so once it's scrolled they are past its edge too, unless the
// drag began on them. Null when nothing is laid out, as in the unit tests.
function getEdges(table, { fromHeadings, fromNames }) {
    const area = table.parentElement;
    if (!area.clientWidth) return null;
    const box = area.getBoundingClientRect();
    const names = area.scrollLeft > 0 && !fromNames ? table.tHead.rows[0].cells[0].offsetWidth : 0;
    const headings = area.scrollTop > 0 && !fromHeadings ? table.tHead.offsetHeight : 0;
    return {
        left: box.left + names,
        top: box.top + headings,
        right: box.left + area.clientWidth,
        bottom: box.top + area.clientHeight,
    };
}

// tableRef: the sheet's table, in the area that scrolls. cellOf(element): the
// cell an element is in, or null. onReach(mode, cell): the mouse came to a cell.
// onDrop(mode, cell): it was let go, with the last cell it came to, or null.
// Returns { start(event, mode), isMoving() }: start a drag from a pointer press,
// and whether the mouse has moved in one.
export function useSheetDrag(tableRef, { cellOf, onReach, onDrop }) {
    const drag = useRef(null);
    const handlers = useStableHandlers({ cellOf, onReach, onDrop });

    useEffect(() => () => drag.current?.stop(), []);

    function start(event, mode) {
        drag.current?.stop();
        const table = tableRef.current;
        const began = {
            fromHeadings: table.tHead.contains(event.target),
            fromNames: event.target.closest("th[scope='row']") !== null,
        };
        let at = { x: event.clientX, y: event.clientY };
        let cell = null;
        let frame = 0;
        let last = null;

        const getPast = () => {
            const edges = getEdges(table, began);
            return edges ? getOvershoot(at, edges) : { x: 0, y: 0 };
        };
        const reach = (element) => {
            const next = table.contains(element) ? handlers.cellOf(element) : null;
            if (!next) return;
            cell = next;
            handlers.onReach(mode, next);
        };
        // Each frame while the mouse is past the edge, still or not.
        const scroll = (time) => {
            const past = getPast();
            if (!past.x && !past.y) {
                frame = 0;
                return;
            }
            // As far on a screen that draws more often, or after a slow frame.
            const frames = last === null ? 1 : Math.min((time - last) / FRAME, 4);
            last = time;
            table.parentElement.scrollBy(
                dragScrollSpeed(past.x) * frames,
                dragScrollSpeed(past.y) * frames,
            );
            // The cell just inside the edge, level with the mouse.
            reach(
                document.elementFromPoint(
                    at.x - past.x - Math.sign(past.x),
                    at.y - past.y - Math.sign(past.y),
                ),
            );
            frame = requestAnimationFrame(scroll);
        };
        // Only when the mouse itself moves: a click that scrolls its cell into
        // view slides other cells under it.
        const move = (moved) => {
            if (moved.clientX === at.x && moved.clientY === at.y) return;
            at = { x: moved.clientX, y: moved.clientY };
            drag.current.moved = true;
            const past = getPast();
            if (!past.x && !past.y) reach(moved.target);
            else if (!frame) {
                last = null;
                frame = requestAnimationFrame(scroll);
            }
        };
        const stop = () => {
            cancelAnimationFrame(frame);
            document.removeEventListener("pointermove", move);
            document.removeEventListener("pointerup", drop);
            document.removeEventListener("pointercancel", drop);
            drag.current = null;
        };
        const drop = () => {
            stop();
            handlers.onDrop(mode, cell);
        };
        document.addEventListener("pointermove", move);
        document.addEventListener("pointerup", drop);
        document.addEventListener("pointercancel", drop);
        drag.current = { stop, moved: false };
    }

    const isMoving = useCallback(() => Boolean(drag.current?.moved), []);
    return { start, isMoving };
}
