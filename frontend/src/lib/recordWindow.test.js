// Which part of the class record's sheet is drawn (spec/roles/professor.md
// §11, T-JM-200): the rows and columns in view and a few beyond them, the
// chosen cell's wherever it is, and gaps that keep the sheet's full size.
import { describe, expect, it } from "vitest";
import {
    dragScrollSpeed,
    getColumnSegments,
    getOvershoot,
    getSegments,
    getWindow,
} from "./recordWindow";

// 60 students and 60 tasks: names 208px wide, then 60 columns of 76px.
const ROW = 32;
const HEADINGS = 5 * ROW;
const STARTS = [0, ...Array.from({ length: 61 }, (_, index) => 208 + index * 76)];
const VIEW = {
    scrollTop: 0,
    scrollLeft: 0,
    height: 700,
    width: 1200,
    rowHeight: ROW,
    headingsHeight: HEADINGS,
    rowCount: 60,
    columnStarts: STARTS,
};
const inView = Math.ceil((VIEW.height - HEADINGS) / ROW);

describe("getWindow", () => {
    it("draws the rows in view and a few beyond, from the top", () => {
        const { firstRow, lastRow } = getWindow(VIEW);
        expect(firstRow).toBe(0);
        expect(lastRow).toBeGreaterThanOrEqual(inView);
        expect(lastRow).toBeLessThan(inView + 12);
    });

    it("draws rows on both sides in the middle", () => {
        const { firstRow, lastRow } = getWindow({ ...VIEW, scrollTop: 20 * ROW });
        expect(firstRow).toBeLessThan(20);
        expect(firstRow).toBeGreaterThan(8);
        expect(lastRow).toBeGreaterThan(20 + inView);
        expect(lastRow).toBeLessThan(20 + inView + 12);
    });

    it("stops at the last row", () => {
        const end = getWindow({ ...VIEW, scrollTop: 60 * ROW - 300 });
        expect(end.lastRow).toBe(59);
        // The footer rows fill the view: no row is asked for past the last.
        const past = getWindow({ ...VIEW, scrollTop: 100 * ROW });
        expect(past.lastRow).toBe(59);
        expect(past.firstRow).toBeLessThanOrEqual(59);
    });

    it("draws the columns in view beside the names, and a few beyond", () => {
        const start = getWindow(VIEW);
        expect(start.firstColumn).toBe(1);
        const shown = Math.ceil((VIEW.width - 208) / 76);
        expect(start.lastColumn).toBeGreaterThanOrEqual(shown);
        expect(start.lastColumn).toBeLessThan(shown + 8);

        const middle = getWindow({ ...VIEW, scrollLeft: 30 * 76 });
        expect(middle.firstColumn).toBeLessThanOrEqual(30);
        expect(middle.firstColumn).toBeGreaterThan(23);
        expect(middle.lastColumn).toBeGreaterThanOrEqual(30 + shown);

        expect(getWindow({ ...VIEW, scrollLeft: 60 * 76 }).lastColumn).toBe(60);
    });

    it("rarely changes while scrolling, so the sheet is seldom drawn again", () => {
        const windows = new Set();
        for (let scrollTop = 20 * ROW; scrollTop < 28 * ROW; scrollTop += 1) {
            windows.add(JSON.stringify(getWindow({ ...VIEW, scrollTop })));
        }
        expect(windows.size).toBeLessThanOrEqual(5);
    });

    it("draws everything where nothing is laid out", () => {
        expect(getWindow({ ...VIEW, width: 0, height: 0 })).toEqual({
            firstRow: 0,
            lastRow: 59,
            firstColumn: 1,
            lastColumn: 60,
        });
        expect(getWindow({ ...VIEW, width: 0, rowCount: 0 }).lastRow).toBe(-1);
    });
});

const sizeOf = (parts) =>
    parts.reduce((sum, part) => sum + ("index" in part ? 1 : part.to - part.from), 0);
const drawn = (parts) => parts.filter((part) => "index" in part).map((part) => part.index);

describe("getSegments", () => {
    it("lists what's drawn, with a gap on each side", () => {
        const parts = getSegments(2, 4, 10, -1);
        expect(parts).toEqual([
            { from: 0, to: 2 },
            { index: 2 },
            { index: 3 },
            { index: 4 },
            { from: 5, to: 10 },
        ]);
    });

    it("draws the chosen row on its own when it's out of view", () => {
        expect(getSegments(20, 21, 60, 3)).toEqual([
            { from: 0, to: 3 },
            { index: 3 },
            { from: 4, to: 20 },
            { index: 20 },
            { index: 21 },
            { from: 22, to: 60 },
        ]);
        expect(drawn(getSegments(20, 21, 60, 59))).toEqual([20, 21, 59]);
        expect(drawn(getSegments(20, 21, 60, 20))).toEqual([20, 21]);
    });

    it("always adds up to the whole", () => {
        for (const [first, last, extra] of [
            [0, 59, -1],
            [0, 10, 40],
            [30, 45, 0],
            [50, 59, 49],
            [0, -1, -1],
        ]) {
            expect(sizeOf(getSegments(first, last, 60, extra))).toBe(60);
        }
        expect(getSegments(0, -1, 0, -1)).toEqual([]);
    });
});

describe("getColumnSegments", () => {
    it("always draws the names, and the chosen cell's column", () => {
        const parts = getColumnSegments({ firstColumn: 20, lastColumn: 22 }, 61, 5);
        expect(drawn(parts)).toEqual([0, 5, 20, 21, 22]);
        expect(parts[1]).toEqual({ from: 1, to: 5 });
        expect(sizeOf(parts)).toBe(61);
    });

    it("has no gap at the start of the sheet", () => {
        const parts = getColumnSegments({ firstColumn: 1, lastColumn: 3 }, 6, 0);
        expect(parts).toEqual([
            { index: 0 },
            { index: 1 },
            { index: 2 },
            { index: 3 },
            { from: 4, to: 6 },
        ]);
    });
});

describe("dragging past the sheet's edge (T-JM-202)", () => {
    const box = { left: 100, top: 50, right: 500, bottom: 300 };

    it("measures how far past each edge the mouse is, and nothing inside", () => {
        expect(getOvershoot({ x: 300, y: 200 }, box)).toEqual({ x: 0, y: 0 });
        expect(getOvershoot({ x: 100, y: 300 }, box)).toEqual({ x: 0, y: 0 });
        expect(getOvershoot({ x: 90, y: 340 }, box)).toEqual({ x: -10, y: 40 });
        expect(getOvershoot({ x: 520, y: 20 }, box)).toEqual({ x: 20, y: -30 });
    });

    it("scrolls that way, faster the further out, up to a limit", () => {
        expect(dragScrollSpeed(0)).toBe(0);
        const speeds = [4, 20, 60].map(dragScrollSpeed);
        expect(speeds[0]).toBeGreaterThan(0);
        expect(speeds[1]).toBeGreaterThan(speeds[0]);
        expect(speeds[2]).toBeGreaterThan(speeds[1]);
        expect(dragScrollSpeed(-20)).toBe(-speeds[1]);
        // At most a row a frame, so the names can still be followed.
        expect(dragScrollSpeed(5000)).toBeLessThanOrEqual(32);
    });
});
