// Course outcomes and their attainment (spec/roles/professor.md §9, T-JM-68):
// an outcome is any criterion of the class's rule; a student attains it at or
// above its passing mark; the class attains it when the share of students who
// did reaches its target.
import { describe, expect, it } from "vitest";
import { getAttainment, getCriterionChoices, getOutcomeGrade } from "./outcomes.js";

const RULE = {
    criteria: [
        {
            id: "co1",
            name: "CO1",
            weight: 0.6,
            children: [
                { id: "co1-tla", name: "TLA", weight: 0.3, children: [] },
                { id: "co1-at", name: "AT", weight: 0.7, children: [] },
            ],
        },
        { id: "exam", name: "Exam", weight: 0.4, children: [] },
    ],
    effectiveMultipliers: { "co1-tla": 0.18, "co1-at": 0.42, exam: 0.4 },
    settings: { rounding: "whole" },
};

const task = (id, maxScore, officialScore) => ({ id, maxScore, officialScore });

function entry(id, name, prelim, midterm = {}) {
    return { id, name, grades: { prelim, midterm, finals: {} } };
}

const ANA = entry(
    1,
    "Ana",
    { "co1-tla": [task(1, 10, 9)], "co1-at": [task(2, 20, 16)], exam: [task(3, 100, 70)] },
    { "co1-at": [task(4, 20, 20)] },
);
const BEN = entry(2, "Ben", { "co1-tla": [task(1, 10, 5)], "co1-at": [task(2, 20, 12)] });

describe("getCriterionChoices", () => {
    it("offers every criterion of the rule, at any level, with its path", () => {
        expect(getCriterionChoices(RULE)).toEqual([
            { id: "co1", name: "CO1" },
            { id: "co1-tla", name: "CO1 › TLA" },
            { id: "co1-at", name: "CO1 › AT" },
            { id: "exam", name: "Exam" },
        ]);
    });
});

describe("getOutcomeGrade", () => {
    it("weighs a parent criterion's leaves, without the rule's rounding", () => {
        // CO1 in Prelim: TLA 90 × 0.3 + AT 80 × 0.7 = 83.
        expect(getOutcomeGrade(ANA, RULE, "co1", "prelim")).toBeCloseTo(83);
        expect(getOutcomeGrade(ANA, RULE, "exam", "prelim")).toBe(70);
        expect(getOutcomeGrade(BEN, RULE, "exam", "prelim")).toBeNull();
    });

    it("is the mean of the terms that have a grade for the course", () => {
        // Prelim 83, Midterm (AT only) 100.
        expect(
            getOutcomeGrade(ANA, RULE, "co1", "course", ["prelim", "midterm", "finals"]),
        ).toBeCloseTo(91.5);
    });
});

describe("getAttainment", () => {
    const outcomes = [
        { criterionKey: "co1", label: "CO1", passingMark: 75, target: 70 },
        { criterionKey: "exam", label: "CO2", passingMark: 75, target: 50 },
    ];

    it("counts who reached each outcome's passing mark, the rate and whether it is attained", () => {
        // CO1: Ana 83 (passed), Ben 5/10 and 12/20: 50 × 0.3 + 60 × 0.7 = 57 (below).
        // CO2: only Ana has a grade, 70 (below).
        expect(getAttainment([ANA, BEN], RULE, outcomes, "prelim")).toEqual([
            { label: "CO1", criterionName: "CO1", passed: 1, below: 1, rate: 50, attained: false },
            { label: "CO2", criterionName: "Exam", passed: 0, below: 1, rate: 0, attained: false },
        ]);
        expect(
            getAttainment([ANA], RULE, [{ ...outcomes[0], target: 100 }], "prelim")[0],
        ).toMatchObject({ passed: 1, rate: 100, attained: true });
    });

    it("has no rate before anyone has a grade", () => {
        expect(getAttainment([BEN], RULE, [outcomes[1]], "prelim")[0]).toMatchObject({
            passed: 0,
            below: 0,
            rate: null,
            attained: false,
        });
    });
});
