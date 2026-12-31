// The class record's column widths (spec/roles/professor.md §11, T-JM-203).
import { describe, expect, it } from "vitest";
import { clampWidth, parseWidths, withWidth } from "./recordWidths";

describe("clampWidth", () => {
    it("keeps a task's column between 48 and 480px, in whole pixels", () => {
        expect(clampWidth(10, "task")).toBe(48);
        expect(clampWidth(120.4, "task")).toBe(120);
        expect(clampWidth(2000, "task")).toBe(480);
    });

    it("keeps the names between 144 and 480px, so the hidden bar's buttons fit over them", () => {
        expect(clampWidth(100, "name")).toBe(144);
        expect(clampWidth(260, "name")).toBe(260);
        expect(clampWidth(2000, "name")).toBe(480);
    });
});

describe("parseWidths", () => {
    it("reads a class's widths by column", () => {
        expect(parseWidths('{"name":260,"task:1":120}')).toEqual({ name: 260, "task:1": 120 });
    });

    it("starts empty from nothing, or from what can't be read", () => {
        for (const stored of [null, "", "{", "[]", "7", "null"]) {
            expect(parseWidths(stored)).toEqual({});
        }
    });

    it("leaves out what isn't a width, and puts the rest within the limits", () => {
        const stored = '{"name":"wide","task:1":5,"task:2":null,"task:3":100}';
        expect(parseWidths(stored)).toEqual({ "task:1": 48, "task:3": 100 });
    });
});

describe("withWidth", () => {
    it("sets one column's width, within the limits", () => {
        const widths = { name: 260, "task:1": 120 };
        expect(withWidth(widths, "task:1", 9000)).toEqual({ name: 260, "task:1": 480 });
        expect(withWidth({}, "name", 20)).toEqual({ name: 144 });
        expect(widths["task:1"]).toBe(120);
    });

    it("forgets a width with null", () => {
        expect(withWidth({ name: 260, "task:1": 120 }, "name", null)).toEqual({ "task:1": 120 });
    });
});
