import { describe, expect, it } from "vitest";
import { getPassSummary } from "./passSummary.js";

// One criterion, so a student's term grade is their one task's percentage.
const RULE = { effectiveMultipliers: { exam: 1 } };
const student = (terms) => ({
    grades: Object.fromEntries(
        Object.entries(terms).map(([term, score]) => [
            term,
            { exam: score === null ? [] : [{ maxScore: 100, officialScore: score }] },
        ]),
    ),
});

describe("getPassSummary", () => {
    const entries = [
        student({ prelim: 90, midterm: 70 }),
        student({ prelim: 75, midterm: null }),
        student({ prelim: 74.9, midterm: 60 }),
        student({ prelim: null, midterm: null }),
    ];

    it("counts a term at the passing grade (75 by default), leaving out who has no grade", () => {
        expect(getPassSummary(entries, RULE, "prelim")).toEqual({
            passed: 2,
            failed: 1,
            rate: 66.7,
        });
        expect(getPassSummary(entries, RULE, "midterm")).toEqual({
            passed: 0,
            failed: 2,
            rate: 0,
        });
    });

    it("counts the final grade, the mean of the terms that have a grade", () => {
        // 80, 75, 67.45 and none
        expect(getPassSummary(entries, RULE, "final")).toEqual({
            passed: 2,
            failed: 1,
            rate: 66.7,
        });
    });

    it("uses the rule's own passing grade", () => {
        const rule = { ...RULE, settings: { passingGrade: 60 } };
        expect(getPassSummary(entries, rule, "midterm")).toEqual({
            passed: 2,
            failed: 0,
            rate: 100,
        });
    });

    it("has no rate when nobody has a grade", () => {
        expect(getPassSummary(entries, RULE, "finals")).toEqual({
            passed: 0,
            failed: 0,
            rate: null,
        });
        expect(getPassSummary([], RULE, "prelim")).toEqual({ passed: 0, failed: 0, rate: null });
    });
});
