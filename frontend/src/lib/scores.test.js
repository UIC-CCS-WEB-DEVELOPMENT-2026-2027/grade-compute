import { describe, expect, it } from "vitest";
import { countedOwnScore, describeAboveMaximum, isAboveMaximum, validateScore } from "./scores.js";

const ok = (text, maxScore) => validateScore(text, maxScore).ok;

describe("validateScore", () => {
    it("accepts an empty value (no score)", () => {
        expect(ok("", 50)).toBe(true);
    });

    it("accepts whole numbers from 0 to maxScore", () => {
        expect(ok("0", 50)).toBe(true);
        expect(ok("45", 50)).toBe(true);
        expect(ok("50", 50)).toBe(true);
    });

    it("rejects decimals, as the API does (spec/api.md §5.4)", () => {
        expect(ok("12.5", 50)).toBe(false);
        expect(ok("12.", 50)).toBe(false);
        expect(ok(".5", 50)).toBe(false);
    });

    it("rejects scores above maxScore", () => {
        expect(ok("51", 50)).toBe(false);
    });

    it("rejects text that is not plain digits", () => {
        expect(ok("-1", 50)).toBe(false);
        expect(ok("abc", 50)).toBe(false);
        expect(ok("1e1", 50)).toBe(false);
        expect(ok(" 5", 50)).toBe(false);
        expect(ok("1.2.3", 50)).toBe(false);
        expect(ok(".", 50)).toBe(false);
    });

    it("rejects more digits than maxScore has", () => {
        expect(ok("05", 9)).toBe(false);
        expect(ok("005", 50)).toBe(false);
        expect(ok("050", 100)).toBe(true);
    });

    it("accepts maxScore as text", () => {
        expect(ok("45", "50")).toBe(true);
        expect(ok("51", "50")).toBe(false);
    });

    it("only limits the digits when maxScore is not a number", () => {
        expect(ok("999", undefined)).toBe(true);
        expect(ok("1000", undefined)).toBe(false);
    });

    it("returns maxScore as a number, for the message", () => {
        expect(validateScore("", "50")).toEqual({ ok: true, maxScore: 50 });
        expect(validateScore("7", 100)).toEqual({ ok: true, maxScore: 100 });
        expect(validateScore("7", undefined)).toMatchObject({ maxScore: NaN });
    });
});

describe("an own score above a lowered maximum (F8, T-JM-165)", () => {
    const task = (studentReportedScore, maxScore) => ({ studentReportedScore, maxScore });

    it("is above only over the maximum", () => {
        expect(isAboveMaximum(task(45, 40))).toBe(true);
        expect(isAboveMaximum(task("45", "40"))).toBe(true);
        expect(isAboveMaximum(task(40, 40))).toBe(false);
        expect(isAboveMaximum(task(null, 40))).toBe(false);
        expect(isAboveMaximum(task(45, null))).toBe(false);
        expect(isAboveMaximum(undefined)).toBe(false);
    });

    it("doesn't count, and any other own score does", () => {
        expect(countedOwnScore(task(45, 40))).toBeNull();
        expect(countedOwnScore(task("38", 40))).toBe(38);
        expect(countedOwnScore(task(0, 40))).toBe(0);
        expect(countedOwnScore(task("", 40))).toBeNull();
    });

    it("says what to do", () => {
        expect(describeAboveMaximum(task(45, 40))).toBe(
            "Your score is above the new maximum of 40. Check it.",
        );
    });
});
