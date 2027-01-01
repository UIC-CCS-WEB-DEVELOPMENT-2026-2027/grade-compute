// Follows which part of the class record's sheet is in view
// (lib/recordWindow.js, T-JM-200), as the sheet scrolls and its size changes.
import { useLayoutEffect, useState } from "react";
import { getWindow } from "@/features/professor/lib/recordWindow";

// What is drawn before the sheet has been measured, which happens before it shows.
const START = { firstRow: 0, lastRow: 23, firstColumn: 1, lastColumn: 17 };

const isSame = (a, b) =>
    a.firstRow === b.firstRow &&
    a.lastRow === b.lastRow &&
    a.firstColumn === b.firstColumn &&
    a.lastColumn === b.lastColumn;

// tableRef: the sheet's table, with a <col> for each column, in the area that
// scrolls. rowCount: the students'. columns: the grid's columns, and widths: the
// changed ones' (useColumnWidths), measured again when they change. Returns
// { firstRow, lastRow, firstColumn, lastColumn }.
export function useRecordWindow(tableRef, { rowCount, columns, widths }) {
    const [shown, setShown] = useState(START);
    useLayoutEffect(() => {
        const table = tableRef.current;
        const area = table.parentElement;
        let columnStarts = [];
        const update = () => {
            const next = getWindow({
                scrollTop: area.scrollTop,
                scrollLeft: area.scrollLeft,
                height: area.clientHeight,
                width: area.clientWidth,
                // Every row has one height, the task row's.
                rowHeight: table.tHead.lastElementChild.offsetHeight,
                headingsHeight: table.tHead.offsetHeight,
                rowCount,
                columnStarts,
            });
            setShown((now) => (isSame(now, next) ? now : next));
        };
        const measure = () => {
            columnStarts = [
                ...[...table.querySelectorAll("col")].map((col) => col.offsetLeft),
                table.offsetWidth,
            ];
            update();
        };
        measure();
        area.addEventListener("scroll", update, { passive: true });
        const observer = new ResizeObserver(measure);
        observer.observe(area);
        return () => {
            area.removeEventListener("scroll", update);
            observer.disconnect();
        };
    }, [tableRef, rowCount, columns, widths]);
    return shown;
}
