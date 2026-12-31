// Characterization tests: these record what grades.js returns today,
// right or wrong (docs/archive/REFACTOR_WORKFLOW.md, Phase 2).
import { describe, expect, it } from "vitest";
import { FIXED_NOW_ISO } from "@/test/fixedDate.js";
import { makeOnePeriodEnrolments, makeTermsEnrolment } from "@/test/apiFixtures.js";
import { makeMixedRecord, makeSeedDb, makeStandardRule, makeTask } from "@/test/fixtures.js";
import {
    updateTermTasks,
    calculateOfficialCriterionGrade,
    calculateOfficialFinalGrade,
    calculateOfficialGrade,
    calculateOfficialTaskPercentage,
    calculateUnofficialFinalGrade,
    calculateUnofficialGrade,
    getOfficialAssessments,
    toTaskList,
    withStudentScore,
    calculateComparedTermGrade,
} from "./grades.js";

const rule = makeStandardRule();

// A record with one criterion's tasks in prelim.
function recordWith(prelim) {
    return { grades: { prelim } };
}

describe("toTaskList", () => {
    it("returns arrays as they are", () => {
        const tasks = [makeTask("a", 10)];
        expect(toTaskList(tasks)).toBe(tasks);
    });

    it("wraps a legacy single task object in a list", () => {
        const exam = { id: "EX", maxScore: 100 };
        expect(toTaskList(exam)).toEqual([exam]);
        expect(toTaskList({ maxScore: 50 })).toEqual([{ maxScore: 50 }]);
    });

    it("returns an empty list for anything else", () => {
        expect(toTaskList(null)).toEqual([]);
        expect(toTaskList(undefined)).toEqual([]);
        expect(toTaskList({})).toEqual([]);
        expect(toTaskList("AT")).toEqual([]);
        expect(toTaskList(5)).toEqual([]);
    });

    // Damaged stored data (docs/archive/ERROR_HANDLING_REVIEW.md E8).
    it("drops list entries that aren't task objects", () => {
        const first = makeTask("a", 10);
        const second = makeTask("b", 20);
        expect(toTaskList([first, null, undefined, "a", 5, [], second])).toEqual([first, second]);
    });
});

describe("damaged task lists", () => {
    const recordWithNullTask = () => {
        const record = makeMixedRecord();
        record.grades.prelim.AT.push(null);
        record.grades.prelim.Exam.unshift(null);
        return record;
    };

    it("ignores a null task when computing grades", () => {
        const record = recordWithNullTask();
        const undamaged = makeMixedRecord();

        expect(calculateOfficialGrade(record, "prelim", rule)).toBe(
            calculateOfficialGrade(undamaged, "prelim", rule),
        );
        expect(calculateUnofficialGrade(record, "prelim", rule)).toBe(
            calculateUnofficialGrade(undamaged, "prelim", rule),
        );
    });

    it("ignores a null task when listing official assessments", () => {
        const record = recordWithNullTask();
        expect(getOfficialAssessments(record.grades.prelim)).toEqual(
            getOfficialAssessments(makeMixedRecord().grades.prelim),
        );
    });
});

describe("the three task states", () => {
    it("official grade counts only official scores and skips custom tasks", () => {
        // AT 90 (a1 only), TLA 80 -> (90 x 0.49 + 80 x 0.21) / 0.70
        expect(calculateOfficialGrade(makeMixedRecord(), "prelim", rule)).toBeCloseTo(87, 10);
    });

    it("expected grade fills gaps with self-reported scores and includes custom tasks", () => {
        // AT mean(90, 90, 50), TLA 80 (official wins over the 60 the student entered)
        expect(calculateUnofficialGrade(makeMixedRecord(), "prelim", rule)).toBeCloseTo(
            77.66666666666667,
            10,
        );
    });

    it("a self-reported score is ignored by the official grade", () => {
        const record = recordWith({ AT: [makeTask("a", 20, null, 15)] });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBeNull();
        expect(calculateUnofficialGrade(record, "prelim", rule)).toBe(75);
    });

    it("an official score on a custom task counts only in the expected grade", () => {
        const record = recordWith({ AT: [makeTask("a", 20, 10, null, { isCustomTask: true })] });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBeNull();
        expect(calculateUnofficialGrade(record, "prelim", rule)).toBe(50);
    });

    it("an empty task is not counted", () => {
        const record = recordWith({ AT: [makeTask("a", 20, 20), makeTask("b", 20)] });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBe(100);
        expect(calculateUnofficialGrade(record, "prelim", rule)).toBe(100);
    });

    it("a score of 0 is a score, not empty", () => {
        const record = recordWith({ AT: [makeTask("a", 20, 0), makeTask("b", 20, 20)] });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBe(50);
    });
});

describe("score parsing", () => {
    it("reads scores and maxScore stored as text", () => {
        const record = recordWith({ AT: [makeTask("a", "50", "45")] });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBe(90);
    });

    it('treats "", null, undefined and non-numbers as empty', () => {
        const record = recordWith({
            AT: [
                makeTask("a", 20, ""),
                makeTask("b", 20, undefined),
                makeTask("c", 20, "abc"),
                makeTask("d", 20, null),
            ],
        });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBeNull();
    });

    it('an official score of "" falls back to the self-reported score', () => {
        const record = recordWith({ AT: [makeTask("a", 20, "", 10)] });
        expect(calculateUnofficialGrade(record, "prelim", rule)).toBe(50);
    });

    it("skips tasks whose maxScore is missing, zero, negative or not a number", () => {
        const record = recordWith({
            AT: [
                makeTask("a", 0, 5),
                makeTask("b", -10, 5),
                makeTask("c", null, 5),
                makeTask("d", "x", 5),
                makeTask("e", 10, 5),
            ],
        });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBe(50);
    });

    it("does not clamp a score above maxScore", () => {
        const record = recordWith({ AT: [makeTask("a", 20, 25)] });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBe(125);
    });
});

describe("criterion and term grade", () => {
    it("every task counts equally, whatever its maxScore", () => {
        const record = recordWith({ AT: [makeTask("a", 10, 10), makeTask("b", 100, 0)] });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBe(50);
    });

    it("weights criteria by effectiveMultipliers", () => {
        const record = recordWith({
            AT: [makeTask("a", 100, 100)],
            TLA: [makeTask("t", 100, 50)],
            Exam: [makeTask("e", 100, 80)],
        });
        // 100 x 0.49 + 50 x 0.21 + 80 x 0.30
        expect(calculateOfficialGrade(record, "prelim", rule)).toBeCloseTo(83.5, 10);
    });

    it('renormalises over the criteria that have a score ("grade so far")', () => {
        const record = recordWith({
            AT: [makeTask("a", 100, 60)],
            TLA: [],
            Exam: [makeTask("e", 100)],
        });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBeCloseTo(60, 10);
    });

    it("ignores tasks stored under criteria that are not in the rule", () => {
        const record = recordWith({
            Removed: [makeTask("r", 100, 100)],
            AT: [makeTask("a", 100, 40)],
        });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBeCloseTo(40, 10);
    });

    it("ignores criteria whose weight is 0, negative or not a number", () => {
        const custom = { effectiveMultipliers: { A: 0, B: -1, C: "x", D: "0.5" } };
        const record = recordWith({
            A: [makeTask("a", 100, 10)],
            B: [makeTask("b", 100, 20)],
            C: [makeTask("c", 100, 30)],
            D: [makeTask("d", 100, 40)],
        });
        expect(calculateOfficialGrade(record, "prelim", custom)).toBe(40);
    });

    it("reads a legacy single-object exam", () => {
        const record = recordWith({ Exam: { id: "EX", maxScore: 100, officialScore: 70 } });
        expect(calculateOfficialGrade(record, "prelim", rule)).toBeCloseTo(70, 10);
    });

    it("accepts the term name in any letter case", () => {
        expect(calculateOfficialGrade(makeMixedRecord(), "Prelim", rule)).toBeCloseTo(87, 10);
        expect(calculateOfficialGrade(makeMixedRecord(), "PRELIM", rule)).toBeCloseTo(87, 10);
    });

    it("returns null when nothing can be computed", () => {
        expect(calculateOfficialGrade(null, "prelim", rule)).toBeNull();
        expect(calculateOfficialGrade({}, "prelim", rule)).toBeNull();
        expect(calculateOfficialGrade(makeMixedRecord(), "prelim", null)).toBeNull();
        expect(calculateOfficialGrade(makeMixedRecord(), "prelim", {})).toBeNull();
        expect(calculateOfficialGrade(makeMixedRecord(), "midterm", rule)).toBeNull();
        expect(calculateOfficialGrade(makeMixedRecord(), "summer", rule)).toBeNull();
        expect(calculateOfficialGrade(makeMixedRecord(), undefined, rule)).toBeNull();
    });
});

describe("final grade", () => {
    it("is the mean of the terms that have a grade", () => {
        const record = {
            grades: {
                prelim: { AT: [makeTask("a", 100, 90)] },
                midterm: { AT: [makeTask("b", 100, 70)] },
                finals: { AT: [] },
            },
        };
        expect(calculateOfficialFinalGrade(record, rule)).toBeCloseTo(80, 10);
        expect(calculateUnofficialFinalGrade(record, rule)).toBeCloseTo(80, 10);
    });

    it("uses each grade type for its own final grade", () => {
        const record = makeMixedRecord();
        expect(calculateOfficialFinalGrade(record, rule)).toBeCloseTo(87, 10);
        expect(calculateUnofficialFinalGrade(record, rule)).toBeCloseTo(77.66666666666667, 10);
    });

    it("is null when no term has a grade", () => {
        expect(calculateOfficialFinalGrade({ grades: {} }, rule)).toBeNull();
        expect(calculateUnofficialFinalGrade(null, rule)).toBeNull();
    });

    it("seed student U1: official 90, expected 90", () => {
        const db = makeSeedDb();
        const record = db.classes[0].studentRecords[0];
        expect(calculateOfficialFinalGrade(record, db.computationRules[0])).toBeCloseTo(90, 10);
        expect(calculateUnofficialFinalGrade(record, db.computationRules[0])).toBeCloseTo(90, 10);
    });
});

describe("updateTermTasks", () => {
    it("replaces one criterion's task list in one term, keeping the rest", () => {
        const record = makeMixedRecord();
        const updated = updateTermTasks(record, "prelim", "AT", (tasks) => [
            ...tasks,
            makeTask("a4", 10),
        ]);
        expect(updated.grades.prelim.AT.map((task) => task.id)).toEqual(["a1", "a2", "a3", "a4"]);
        expect(updated.grades.prelim.TLA).toBe(record.grades.prelim.TLA);
        expect(record.grades.prelim.AT).toHaveLength(3);
    });

    it("starts a term or criterion that has no tasks yet", () => {
        const updated = updateTermTasks({}, "finals", "Exam", (tasks) => [
            ...tasks,
            makeTask("e", 50),
        ]);
        expect(updated.grades.finals.Exam.map((task) => task.id)).toEqual(["e"]);
    });
});

describe("withStudentScore", () => {
    it("saves the score and stamps the first score time", () => {
        const task = makeTask("a", 20);
        expect(withStudentScore(task, "15")).toEqual({
            ...task,
            studentReportedScore: "15",
            studentScoredAt: FIXED_NOW_ISO,
        });
    });

    it("keeps the original score time when the score changes", () => {
        const task = makeTask("a", 20, null, 10, { studentScoredAt: "2026-09-01T00:00:00.000Z" });
        expect(withStudentScore(task, 12).studentScoredAt).toBe("2026-09-01T00:00:00.000Z");
    });

    it("clears the score time when the score is cleared", () => {
        const task = makeTask("a", 20, null, 10, { studentScoredAt: "2026-09-01T00:00:00.000Z" });
        expect(withStudentScore(task, "")).toMatchObject({
            studentReportedScore: "",
            studentScoredAt: null,
        });
        expect(withStudentScore(task, null)).toMatchObject({
            studentReportedScore: null,
            studentScoredAt: null,
        });
        expect(withStudentScore(task, undefined).studentScoredAt).toBeNull();
    });

    it("a score of 0 is a score and gets a time", () => {
        expect(withStudentScore(makeTask("a", 20), 0).studentScoredAt).toBe(FIXED_NOW_ISO);
    });

    it("does not change the task it was given", () => {
        const task = makeTask("a", 20);
        withStudentScore(task, 5);
        expect(task.studentReportedScore).toBeNull();
    });
});

describe("getOfficialAssessments", () => {
    it("lists non-custom tasks whose official score is not null or undefined", () => {
        const termGrades = makeMixedRecord().grades.prelim;
        expect(getOfficialAssessments(termGrades).map((task) => task.id)).toEqual(["a1", "t1"]);
    });

    it('counts an official score of "" as official (docs/AUDIT.md B10)', () => {
        const termGrades = { AT: [makeTask("a", 20, ""), makeTask("b", 20, 0), makeTask("c", 20)] };
        expect(getOfficialAssessments(termGrades).map((task) => task.id)).toEqual(["a", "b"]);
    });

    it("skips custom tasks even when they have an official score", () => {
        const termGrades = { AT: [makeTask("a", 20, 10, null, { isCustomTask: true })] };
        expect(getOfficialAssessments(termGrades)).toEqual([]);
    });

    it("returns an empty list when there are no term grades", () => {
        expect(getOfficialAssessments(null)).toEqual([]);
        expect(getOfficialAssessments(undefined)).toEqual([]);
    });
});

// The class record's computed columns (spec/roles/professor.md §5, T-JM-86).
describe("a task's official percentage and a criterion's official grade", () => {
    // CO1 (TLA 30%, AT 70%) is 60% of the grade, the exam 40%; base 40; empty
    // tasks counted as zero.
    const outcomesRule = {
        criteria: [
            {
                id: "co1",
                name: "CO1",
                weight: 0.6,
                children: [
                    { id: "tla", name: "TLA", weight: 0.3, children: [] },
                    { id: "at", name: "AT", weight: 0.7, children: [] },
                ],
            },
            { id: "exam", name: "Exam", weight: 0.4, children: [] },
        ],
        effectiveMultipliers: { tla: 0.18, at: 0.42, exam: 0.4 },
        settings: {
            conversion: "linear",
            conversionBase: 40,
            emptyTasks: "zero",
            rounding: "whole",
            conversionTable: [],
        },
    };
    const record = recordWith({
        tla: [makeTask("t1", 10, 8), makeTask("t2", 10)], // 88 and 40 (empty) → 64
        at: [makeTask("a1", 20, 15)], // 85
        exam: [],
    });

    it("lifts a task's percentage by the linear base, and counts an empty task as 0 when the rule does", () => {
        expect(calculateOfficialTaskPercentage(makeTask("t1", 10, 8), outcomesRule)).toBe(88);
        expect(calculateOfficialTaskPercentage(makeTask("t2", 10), outcomesRule)).toBe(40);
        expect(calculateOfficialTaskPercentage(makeTask("t2", 10), rule)).toBeNull();
        expect(calculateOfficialTaskPercentage(makeTask("t1", 10, 7), rule)).toBe(70);
        expect(calculateOfficialTaskPercentage(makeTask("t3", 0, 7), rule)).toBeNull();
    });

    it("gives a leaf the mean of its tasks and a parent the weighted mean of its leaves, unrounded", () => {
        expect(calculateOfficialCriterionGrade(record, "prelim", outcomesRule, "tla")).toBe(64);
        expect(calculateOfficialCriterionGrade(record, "prelim", outcomesRule, "at")).toBe(85);
        // 64 × 0.3 + 85 × 0.7 = 78.7, not rounded to 79.
        expect(calculateOfficialCriterionGrade(record, "prelim", outcomesRule, "co1")).toBeCloseTo(
            78.7,
            9,
        );
        // The term grade is rounded; the criterion grades are not.
        expect(calculateOfficialGrade(record, "prelim", outcomesRule)).toBe(79);
    });

    it("is null for a criterion with nothing to count, or one the rule doesn't have", () => {
        expect(calculateOfficialCriterionGrade(record, "prelim", outcomesRule, "exam")).toBeNull();
        expect(calculateOfficialCriterionGrade(record, "prelim", outcomesRule, "quiz")).toBeNull();
        expect(calculateOfficialCriterionGrade(record, "midterm", outcomesRule, "co1")).toBeNull();
    });

    it("reads a rule's leaves from effectiveMultipliers when it has no criteria tree", () => {
        const flat = { effectiveMultipliers: { AT: 0.7, Exam: 0.3 } };
        const flatRecord = recordWith({ AT: [makeTask("a", 20, 15)] });
        expect(calculateOfficialCriterionGrade(flatRecord, "prelim", flat, "AT")).toBe(75);
    });
});

describe("a released term counts official scores only", () => {
    const record = makeTermsEnrolment();

    it("counts official scores only in a released term", () => {
        const { rule } = record;
        expect(calculateUnofficialGrade(record, "prelim", rule)).toBeCloseTo(86.4);
        expect(calculateUnofficialGrade(record, "Prelim", rule)).toBeCloseTo(86.4);
        expect(calculateUnofficialGrade(record, "finals", rule)).toBeCloseTo(85.2);
        expect(calculateUnofficialFinalGrade(record, rule)).toBeCloseTo(87.7333, 3);
        expect(calculateOfficialFinalGrade(record, rule)).toBeCloseTo(86.5333, 3);
    });

    it("takes the class's status without termGrades", () => {
        const older = { ...record, class: { ...record.class, termGrades: undefined } };
        expect(calculateUnofficialFinalGrade(older, record.rule)).toBeCloseTo(88.2667, 3);
    });

    it("counts an empty official score as 0 in a released term, under that rule", () => {
        const prelim = {
            Labs: [makeTask("a", 100, 84), makeTask("b", 100, null, 90)],
            Exam: [makeTask("e", 100, 90)],
        };
        const zero = { ...record.rule, settings: { emptyTasks: "zero" } };
        const released = makeTermsEnrolment({ prelim: "finalized" }, { prelim });
        const open = makeTermsEnrolment({}, { prelim });
        expect(calculateUnofficialGrade(released, "prelim", zero)).toBeCloseTo(61.2);
        expect(calculateUnofficialGrade(open, "prelim", zero)).toBeCloseTo(88.2);
    });

    it("compares a term with the counts it is given, released or not", () => {
        const counts = { preferOwn: true, ownScores: true, customTasks: true };
        expect(calculateComparedTermGrade(record, "prelim", record.rule, counts)).toBeCloseTo(88);
    });
});

describe("a one-period class", () => {
    it.each([
        ["entering", 88],
        ["under_review", 86.4],
        ["finalized", 86.4],
    ])("gives its expected grade while %s", (status, expected) => {
        for (const record of makeOnePeriodEnrolments(status)) {
            const { rule } = record;
            expect(calculateUnofficialGrade(record, "prelim", rule)).toBeCloseTo(expected);
            expect(calculateUnofficialFinalGrade(record, rule)).toBeCloseTo(expected);
            expect(calculateOfficialFinalGrade(record, rule)).toBeCloseTo(86.4);
        }
    });
});
