// @vitest-environment jsdom
// How wide a class record's column has to be for its texts (T-JM-203).
import { afterEach, describe, expect, it, vi } from "vitest";
import { getFittingWidth } from "./fittingWidth";

describe("getFittingWidth", () => {
    afterEach(() => vi.restoreAllMocks());

    it("is the widest text in the heading's font, with the cell's padding and line", () => {
        const context = { font: "", measureText: (text) => ({ width: text.length * 10.2 }) };
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context);
        const heading = document.createElement("div");
        heading.style.cssText =
            "font: 600 14px Sans; padding: 0 8px; border-right: 1px solid black";
        document.body.append(heading);

        // "Seatwork" is 81.6px, and 17px go around it. One more against rounding.
        expect(getFittingWidth(heading, ["Lab", "Seatwork", ""])).toBe(Math.ceil(81.6 + 17) + 1);
        expect(context.font).toBe("600 14px Sans");
        heading.remove();
    });

    it("gives every digit a zero's room, as the scores' digits have", () => {
        const measured = [];
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
            measureText: (text) => {
                measured.push(text);
                return { width: 0 };
            },
        });
        getFittingWidth(document.createElement("div"), ["11.5"]);
        expect(measured).toEqual(["00.0"]);
    });
});
