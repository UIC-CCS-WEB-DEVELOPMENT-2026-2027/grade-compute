// The grade engine with a rule's settings (spec/grading-rules.md §4, "Rule
// settings", T-JM-63). grades.test.js records today's behaviour, which a rule
// without settings keeps; these tests change one setting at a time.
import { describe, expect, it } from "vitest";
import { makeTask } from "@/test/fixtures.js";
import {
    calculateOfficialFinalGrade,
    calculateOfficialGrade,
    calculateUnofficialFinalGrade,
    calculateUnofficialGrade,
} from "./grades.js";
import { getSandboxPlan } from "./sandbox.js";

// Two criteria, Written 40% and Exam 60%.
function ruleWith(settings) {
    return { effectiveMultipliers: { written: 0.4, exam: 0.6 }, settings };
}

// Written: 8/10 official, 15/20 self-reported, and one empty task of 10.
// Exam: 70/100 official.
const record = {
    grades: {
        prelim: {
            written: [makeTask("w1", 10, 8), makeTask("w2", 20, null, 15), makeTask("w3", 10)],
            exam: [makeTask("e1", 100, 70)],
        },
    },
};

// TLA 30% and Exam 70% on a base of 40, rounded to whole grades: under this
// rule some exact halves, such as 83.5, are held as 83.49999999999999.
const COLLEGE_HALVES = {
    effectiveMultipliers: { tla: 0.3, exam: 0.7 },
    settings: {
        conversion: "linear",
        conversionBase: 40,
        emptyTasks: "zero",
        rounding: "whole",
    },
};

// One task of 20 in each criterion.
const halves = (tla, exam) => ({
    grades: { prelim: { tla: [makeTask("t", 20, tla)], exam: [makeTask("e", 20, exam)] } },
});

describe("a rule's settings in the grade engine", () => {
    it("grades as before when the rule sets nothing", () => {
        // Written 80 (official only), Exam 70.
        expect(calculateOfficialGrade(record, "prelim", ruleWith(undefined))).toBeCloseTo(74);
        expect(calculateOfficialGrade(record, "prelim", ruleWith({}))).toBeCloseTo(74);
        // Written (80 + 75) / 2 = 77.5, Exam 70.
        expect(calculateUnofficialGrade(record, "prelim", ruleWith({}))).toBeCloseTo(73);
    });

    it("lifts each task onto a linear base", () => {
        const rule = ruleWith({ conversion: "linear", conversionBase: 40 });
        // Written 80 → 88, Exam 70 → 82.
        expect(calculateOfficialGrade(record, "prelim", rule)).toBeCloseTo(0.4 * 88 + 0.6 * 82);
        // Written (88 + 85) / 2 = 86.5.
        expect(calculateUnofficialGrade(record, "prelim", rule)).toBeCloseTo(0.4 * 86.5 + 0.6 * 82);
    });

    it("adds up a criterion's scores with component totals", () => {
        const rule = ruleWith({ componentTotals: true });
        // Expected Written: (8 + 15) / (10 + 20) = 76.67, not the mean 77.5.
        expect(calculateUnofficialGrade(record, "prelim", rule)).toBeCloseTo(
            0.4 * ((23 / 30) * 100) + 0.6 * 70,
        );
    });

    it("counts an empty task as zero in the official grade only", () => {
        const rule = ruleWith({ emptyTasks: "zero" });
        // Official Written: 8/10 and the two tasks with no official score as 0: (80 + 0 + 0) / 3.
        expect(calculateOfficialGrade(record, "prelim", rule)).toBeCloseTo(
            0.4 * (80 / 3) + 0.6 * 70,
        );
        // The expected grade still treats the empty task as to come.
        expect(calculateUnofficialGrade(record, "prelim", rule)).toBeCloseTo(73);
    });

    it("never counts a student's own task as zero in the official grade", () => {
        const custom = {
            grades: {
                prelim: { written: [makeTask("c1", 10, null, null, { isCustomTask: true })] },
            },
        };
        expect(
            calculateOfficialGrade(custom, "prelim", ruleWith({ emptyTasks: "zero" })),
        ).toBeNull();
    });

    it("rounds the term and final grades to a whole number", () => {
        const rule = ruleWith({ rounding: "whole" });
        const twoTerms = {
            grades: {
                prelim: { written: [makeTask("w", 100, 84)], exam: [makeTask("e", 100, 85)] },
                midterm: { written: [makeTask("w", 100, 90)], exam: [makeTask("e", 100, 90)] },
            },
        };
        // Prelim 84.6 → 85; Midterm 90; final (85 + 90) / 2 = 87.5 → 88.
        expect(calculateOfficialGrade(twoTerms, "prelim", rule)).toBe(85);
        expect(calculateOfficialFinalGrade(twoTerms, rule)).toBe(88);
        expect(calculateUnofficialFinalGrade(twoTerms, rule)).toBe(88);
    });

    // T-JM-222: a computer holds these exact halves as slightly less.
    it.each([
        [1, 6, 54],
        [2, 7, 57],
        [4, 19, 84],
        [11, 6, 63],
    ])("rounds an exact half up: TLA %i/20 and Exam %i/20 give %i", (tla, exam, expected) => {
        const rounded = { ...COLLEGE_HALVES, settings: { ...COLLEGE_HALVES.settings } };
        expect(calculateOfficialGrade(halves(tla, exam), "prelim", rounded)).toBe(expected);
        expect(calculateUnofficialGrade(halves(tla, exam), "prelim", rounded)).toBe(expected);
    });

    it("rounds every grade as exact fractions do", () => {
        // Numbers that look random and are the same on every run.
        let seed = 20270102;
        const next = (below) => {
            seed = (seed * 48271) % 2147483647;
            return seed % below;
        };
        const maxes = [5, 10, 15, 20, 25, 30, 40, 50, 60, 100];
        const wrong = [];
        let halvesSeen = 0;
        for (let student = 0; student < 2000; student += 1) {
            const tasks = Array.from({ length: 1 + next(3) }, () => {
                const max = maxes[next(maxes.length)];
                return { max, score: next(max + 1) };
            });
            const examMax = maxes[next(maxes.length)];
            const exam = { max: examMax, score: next(examMax + 1) };
            const entry = {
                grades: {
                    prelim: {
                        tla: tasks.map(({ max, score }, index) =>
                            makeTask(`t${index}`, max, score),
                        ),
                        exam: [makeTask("e", exam.max, exam.score)],
                    },
                },
            };
            // The same grade as one fraction of whole numbers. Every maximum
            // divides 600, so a task is (40 × 600 + 60 × score × 600 / max) / 600.
            const lifted = ({ max, score }) =>
                40n * 600n + 60n * BigInt(score) * (600n / BigInt(max));
            const count = BigInt(tasks.length);
            const sum = tasks.reduce((total, task) => total + lifted(task), 0n);
            const top = 3n * sum + 7n * lifted(exam) * count;
            const bottom = 10n * 600n * count;
            const expected = Number((2n * top + bottom) / (2n * bottom));
            if ((2n * top) % bottom === 0n && ((2n * top) / bottom) % 2n === 1n) halvesSeen += 1;
            if (calculateOfficialGrade(entry, "prelim", COLLEGE_HALVES) !== expected) {
                wrong.push({ tasks, exam, expected });
            }
        }
        expect(wrong).toEqual([]);
        // The check means something only if exact halves came up.
        expect(halvesSeen).toBeGreaterThan(10);
    });

    it("rounds a final grade whose mean is exactly a half", () => {
        const rule = ruleWith({ rounding: "whole" });
        const halfTerms = {
            grades: Object.fromEntries(
                [
                    ["prelim", 84],
                    ["midterm", 85],
                ].map(([term, grade]) => [
                    term,
                    { written: [makeTask("w", 100, grade)], exam: [makeTask("e", 100, grade)] },
                ]),
            ),
        };
        expect(calculateOfficialFinalGrade(halfTerms, rule)).toBe(85);
    });

    it("changes no unrounded grade by more than a billionth", () => {
        const exact = {
            ...COLLEGE_HALVES,
            settings: { ...COLLEGE_HALVES.settings, rounding: "none" },
        };
        for (let tla = 0; tla <= 20; tla += 1) {
            for (let exam = 0; exam <= 20; exam += 1) {
                const grade = calculateOfficialGrade(halves(tla, exam), "prelim", exact);
                const fraction = (3 * (800 + 60 * tla) + 7 * (800 + 60 * exam)) / 200;
                expect(Math.abs(grade - fraction)).toBeLessThanOrEqual(1e-9);
            }
        }
    });

    it("turns the initial grade into the term grade with a conversion table", () => {
        const rule = ruleWith({
            conversion: "table",
            conversionTable: [
                { min: 0, grade: 60 },
                { min: 70, grade: 75 },
                { min: 74, grade: 77 },
            ],
        });
        // Official initial grade 74 → 77; expected 73 → 75.
        expect(calculateOfficialGrade(record, "prelim", rule)).toBe(77);
        expect(calculateUnofficialGrade(record, "prelim", rule)).toBe(75);
    });
});

describe("a rule's settings in the sandbox", () => {
    // Prelim: Written 8/10 scored plus one upcoming task; the Exam to come.
    const planRecord = {
        grades: { prelim: { written: [makeTask("w1", 10, 8)] } },
        targetGradeSandbox: {
            terms: { prelim: { criteria: { written: { upcoming: 1 } } } },
        },
    };
    const rules = (settings) => ({
        ...ruleWith(settings),
        criteria: [
            { id: "written", name: "Written", weight: 0.4, children: [] },
            { id: "exam", name: "Exam", weight: 0.6, children: [] },
        ],
    });

    it("plans as before when the rule sets nothing", () => {
        // 0.4 × (80 + R) / 2 + 0.6 × R = 16 + 0.8R = 85 → R = 86.25.
        const plan = getSandboxPlan(planRecord, rules({}), "prelim", 85);
        expect(plan.status).toBe("required");
        expect(plan.required).toBe(86.25);
    });

    it("solves for the raw percentage on a linear base", () => {
        // Each task 40 + 0.6x: 0.4 × (88 + 40 + 0.6R) / 2 + 0.6 × (40 + 0.6R) = 49.6 + 0.48R = 85
        // → R = 73.75.
        const plan = getSandboxPlan(
            planRecord,
            rules({ conversion: "linear", conversionBase: 40 }),
            "prelim",
            85,
        );
        expect(plan.required).toBe(73.75);
        expect(plan.projected).toBeGreaterThanOrEqual(85);
    });

    it("weighs the upcoming task by its expected maximum with component totals", () => {
        // Written (8 + 10R/100) / 20 = 40 + R/2: 0.4 × (40 + R/2) + 0.6R = 85 → R = 86.25, the same
        // as the mean here.
        const plan = getSandboxPlan(planRecord, rules({ componentTotals: true }), "prelim", 85);
        expect(plan.required).toBe(86.25);
    });

    it("aims for the grade that rounds up to the target", () => {
        // 16 + 0.8R = 84.5 → R = 85.625, shown as 85.63; the grade then rounds to 85.
        const plan = getSandboxPlan(planRecord, rules({ rounding: "whole" }), "prelim", 85);
        expect(plan.required).toBe(85.63);
        expect(plan.projected).toBe(85);
    });

    it("reaches a whole target that needs an exact half", () => {
        // TLA 4/20 is 52 on the base, so the Exam needs (83.5 − 15.6) / 0.7 = 97, which is 19/20.
        const halfRecord = {
            grades: { prelim: { tla: [makeTask("t", 20, 4)] } },
            targetGradeSandbox: {
                terms: { prelim: { criteria: { exam: { upcoming: 1 } } } },
            },
        };
        const halfRules = {
            ...COLLEGE_HALVES,
            criteria: [
                { id: "tla", name: "TLA", weight: 0.3, children: [] },
                { id: "exam", name: "Exam", weight: 0.7, children: [] },
            ],
        };
        const plan = getSandboxPlan(halfRecord, halfRules, "prelim", 84);
        expect(plan.required).toBe(95);
        expect(plan.projected).toBe(84);
    });

    it("aims for the lowest initial grade the table turns into the target", () => {
        const table = [
            { min: 0, grade: 60 },
            { min: 70, grade: 85 },
        ];
        // An initial 70 is enough: 16 + 0.8R = 70 → R = 67.5.
        const plan = getSandboxPlan(
            planRecord,
            rules({ conversion: "table", conversionTable: table }),
            "prelim",
            85,
        );
        expect(plan.required).toBe(67.5);
        expect(plan.projected).toBe(85);
        expect(
            getSandboxPlan(
                planRecord,
                rules({ conversion: "table", conversionTable: table }),
                "prelim",
                90,
            ).status,
        ).toBe("impossible");
    });
});
