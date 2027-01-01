// Characterization tests for sandbox.js (Target Grade Sandbox maths).
import { describe, expect, it } from "vitest";
import { makeOnePeriodEnrolments, makeTermsEnrolment } from "@/test/apiFixtures.js";
import { makeMixedRecord, makeSeedDb, makeStandardRule, makeTask } from "@/test/fixtures.js";
import {
    getCoursePlan,
    getCriterionSettings,
    getSandboxPlan,
    MAX_UPCOMING,
    requiredScore,
    roundUp2,
    setDraftScore,
    taskPercent,
    updateSandboxSettings,
    withDraftScores,
    withoutPlanSettings,
    toUpcomingCount,
} from "./sandbox.js";
import { getClassTerms } from "./terms.js";

const rule = makeStandardRule();

function withTermSettings(record, settings, term = "prelim") {
    return {
        ...record,
        targetGradeSandbox: { ...record.targetGradeSandbox, terms: { [term]: settings } },
    };
}

describe("roundUp2", () => {
    it("rounds up to 2 decimals, with a tiny tolerance for exact values", () => {
        expect(roundUp2(84.999)).toBe(85);
        expect(roundUp2(85)).toBe(85);
        expect(roundUp2(85.001)).toBe(85.01);
        expect(roundUp2(33.333333)).toBe(33.34);
        expect(roundUp2(0.004)).toBe(0.01);
        expect(roundUp2(100.0000000001)).toBe(100.01);
    });
});

describe("taskPercent", () => {
    it("uses the official score, else the self-reported score", () => {
        expect(taskPercent(makeTask("a", 20, 18, 10))).toBe(90);
        expect(taskPercent(makeTask("a", 20, null, 10))).toBe(50);
        expect(taskPercent(makeTask("a", 20, "", "10"))).toBe(50);
    });

    it("includes custom tasks, even with an official score", () => {
        expect(taskPercent(makeTask("a", 50, null, 45, { isCustomTask: true }))).toBe(90);
        expect(taskPercent(makeTask("a", 50, 25, null, { isCustomTask: true }))).toBe(50);
    });

    it("is null without a score or without a usable maxScore", () => {
        expect(taskPercent(makeTask("a", 20))).toBeNull();
        expect(taskPercent(makeTask("a", 0, 5))).toBeNull();
        expect(taskPercent(makeTask("a", null, 5))).toBeNull();
        expect(taskPercent(null)).toBeNull();
    });
});

describe("getCriterionSettings", () => {
    it("defaults to 1 upcoming task when the criterion has no tasks, otherwise 0", () => {
        expect(getCriterionSettings({}, "prelim", "AT", 0)).toEqual({
            upcoming: 1,
            expected: null,
        });
        expect(getCriterionSettings({}, "prelim", "AT", 3)).toEqual({
            upcoming: 0,
            expected: null,
        });
        expect(getCriterionSettings(null, "prelim", "AT", 0)).toEqual({
            upcoming: 1,
            expected: null,
        });
    });

    it("rounds and clamps upcoming to 0–20 and clamps expected to 0–100", () => {
        const settings = (criteria) =>
            getCriterionSettings(
                { targetGradeSandbox: { terms: { prelim: { criteria } } } },
                "prelim",
                "AT",
                0,
            );
        expect(settings({ AT: { upcoming: 2.6, expected: 120 } })).toEqual({
            upcoming: 3,
            expected: 100,
        });
        expect(settings({ AT: { upcoming: 50, expected: -5 } })).toEqual({
            upcoming: 20,
            expected: 0,
        });
        expect(settings({ AT: { upcoming: -3, expected: "75.5" } })).toEqual({
            upcoming: 0,
            expected: 75.5,
        });
        expect(settings({ AT: { upcoming: "", expected: "" } })).toEqual({
            upcoming: 1,
            expected: null,
        });
        expect(MAX_UPCOMING).toBe(20);
    });

    it("reads the legacy upcomingAT, upcomingTLA and expectedExamScore settings", () => {
        const record = {
            targetGradeSandbox: {
                terms: { prelim: { upcomingAT: 2, upcomingTLA: 4, expectedExamScore: 80 } },
            },
        };
        expect(getCriterionSettings(record, "prelim", "AT", 5)).toEqual({
            upcoming: 2,
            expected: null,
        });
        expect(getCriterionSettings(record, "prelim", "TLA", 5)).toEqual({
            upcoming: 4,
            expected: null,
        });
        expect(getCriterionSettings(record, "prelim", "Exam", 5)).toEqual({
            upcoming: 0,
            expected: 80,
        });
        expect(getCriterionSettings(record, "prelim", "Other", 5)).toEqual({
            upcoming: 0,
            expected: null,
        });
    });

    it("saved criterion settings win over the legacy ones", () => {
        const record = {
            targetGradeSandbox: {
                terms: {
                    prelim: {
                        upcomingAT: 2,
                        expectedExamScore: 80,
                        criteria: { AT: { upcoming: 5 }, Exam: { expected: null } },
                    },
                },
            },
        };
        expect(getCriterionSettings(record, "prelim", "AT", 5)).toEqual({
            upcoming: 5,
            expected: null,
        });
        expect(getCriterionSettings(record, "prelim", "Exam", 5)).toEqual({
            upcoming: 0,
            expected: null,
        });
    });
});

describe("getSandboxPlan", () => {
    it("describes each criterion of the rule", () => {
        const plan = getSandboxPlan(makeMixedRecord(), rule, "prelim", 80);
        const summary = plan.criteria.map(({ tasks, ...rest }) => ({
            ...rest,
            taskCount: tasks.length,
        }));

        expect(summary[0]).toMatchObject({
            id: "AT",
            name: "AT",
            path: ["Classwork", "AT"],
            scoredCount: 3,
            openTasks: 0,
            upcoming: 0,
            expected: null,
            slots: 0,
            usesRequired: false,
            counted: true,
            requiredPart: 0,
            taskCount: 3,
        });
        expect(summary[0].weight).toBeCloseTo(0.49, 10);
        expect(summary[0].scoredAverage).toBeCloseTo(76.66666666666667, 10);
        expect(summary[0].fixedPart).toBeCloseTo(76.66666666666667, 10);

        expect(summary[1]).toMatchObject({
            id: "TLA",
            path: ["Classwork", "TLA"],
            scoredCount: 1,
            scoredAverage: 80,
            openTasks: 1,
            slots: 1,
            usesRequired: true,
            counted: true,
            fixedPart: 40,
            requiredPart: 0.5,
        });
        expect(summary[2]).toMatchObject({
            id: "Exam",
            path: ["Exam"],
            scoredCount: 0,
            scoredAverage: null,
            openTasks: 1,
            slots: 1,
            usesRequired: true,
            counted: true,
            fixedPart: 0,
            requiredPart: 1,
        });
        expect(plan.criteria[1].tasks.map((item) => item.percent)).toEqual([80, null]);
    });

    it('status "required": the percentage needed on each remaining task', () => {
        const plan = getSandboxPlan(makeMixedRecord(), rule, "prelim", 80);
        expect(plan).toMatchObject({
            status: "required",
            target: 80,
            required: 84.04,
            requiredSlots: 2,
        });
        expect(plan.requiredRaw).toBeCloseTo(84.03292181069959, 10);
        expect(plan.projected).toBeCloseTo(80.00286666666668, 10);
        expect(plan.best).toBeCloseTo(86.46666666666667, 10);
        expect(plan.worst).toBeCloseTo(45.96666666666667, 10);
    });

    it('status "impossible": even 100% on every remaining task is not enough', () => {
        // The target defaults to the record's 90.
        const plan = getSandboxPlan(makeMixedRecord(), rule, "prelim");
        expect(plan).toMatchObject({
            status: "impossible",
            target: 90,
            required: null,
            requiredSlots: 2,
        });
        expect(plan.requiredRaw).toBeCloseTo(108.72427983539094, 10);
        expect(plan.projected).toBeCloseTo(86.46666666666667, 10);
    });

    it('status "reached": the target is met even with 0% on the remaining tasks', () => {
        const plan = getSandboxPlan(makeMixedRecord(), rule, "prelim", 40);
        expect(plan).toMatchObject({ status: "reached", required: 0, requiredSlots: 2 });
        expect(plan.requiredRaw).toBeCloseTo(-14.73251028806585, 10);
        expect(plan.projected).toBeCloseTo(45.96666666666667, 10);
    });

    it('status "complete": every open task has an expected %, so nothing uses the required value', () => {
        const record = withTermSettings(makeMixedRecord(), {
            criteria: { TLA: { expected: 70 }, Exam: { expected: 80 } },
        });
        const plan = getSandboxPlan(record, rule, "prelim");
        expect(plan).toMatchObject({
            status: "complete",
            required: null,
            requiredRaw: null,
            requiredSlots: 0,
        });
        // AT 76.67 x 0.49 + TLA (80 + 70) / 2 x 0.21 + Exam 80 x 0.30
        expect(plan.projected).toBeCloseTo(77.31666666666668, 10);
        expect(plan.best).toBeCloseTo(plan.projected, 10);
        expect(plan.worst).toBeCloseTo(plan.projected, 10);
        expect(plan.criteria[1]).toMatchObject({
            usesRequired: false,
            expected: 70,
            fixedPart: 75,
            requiredPart: 0,
        });
    });

    it('status "empty": no tasks and no upcoming tasks', () => {
        const record = withTermSettings(
            { grades: { prelim: {} } },
            { criteria: { AT: { upcoming: 0 }, TLA: { upcoming: 0 }, Exam: { upcoming: 0 } } },
        );
        expect(getSandboxPlan(record, rule, "prelim")).toMatchObject({
            status: "empty",
            target: 90,
            required: null,
            requiredRaw: null,
            requiredSlots: 0,
            projected: null,
            best: null,
            worst: null,
        });
    });

    it("a term with no tasks plans one upcoming task per criterion", () => {
        const record = makeSeedDb().classes[0].studentRecords[0];
        const plan = getSandboxPlan(record, rule, "midterm");
        expect(plan).toMatchObject({
            status: "required",
            required: 90,
            requiredSlots: 3,
            worst: 0,
        });
        expect(plan.best).toBeCloseTo(100, 10);
        expect(plan.criteria.map((criterion) => criterion.upcoming)).toEqual([1, 1, 1]);
    });

    it("seed student U1, prelim: 90% needed on the 2 remaining tasks", () => {
        const record = makeSeedDb().classes[0].studentRecords[0];
        const plan = getSandboxPlan(record, rule, "prelim");
        expect(plan).toMatchObject({
            status: "required",
            target: 90,
            required: 90,
            requiredSlots: 2,
        });
        expect(plan.projected).toBeCloseTo(90, 10);
        expect(plan.best).toBeCloseTo(95.1, 10);
        expect(plan.worst).toBeCloseTo(44.1, 10);
    });

    it("upcoming tasks add slots to a criterion that already has scores", () => {
        const record = withTermSettings(makeMixedRecord(), { criteria: { AT: { upcoming: 2 } } });
        const at = getSandboxPlan(record, rule, "prelim", 80).criteria[0];
        expect(at).toMatchObject({ slots: 2, upcoming: 2, usesRequired: true, requiredPart: 0.4 });
        expect(at.fixedPart).toBeCloseTo(46, 10);
    });

    it("leaves out a criterion with no tasks and no upcoming tasks, and renormalises", () => {
        const record = withTermSettings(
            { grades: { prelim: { AT: [makeTask("a", 100, 60)] } } },
            { criteria: { TLA: { upcoming: 0 }, Exam: { upcoming: 0 } } },
        );
        const plan = getSandboxPlan(record, rule, "prelim", 90);
        expect(plan.status).toBe("complete");
        expect(plan.projected).toBeCloseTo(60, 10);
        expect(plan.criteria.map((criterion) => criterion.counted)).toEqual([true, false, false]);
    });

    it('returns "empty" without a rule or a record', () => {
        expect(getSandboxPlan(makeMixedRecord(), null, "prelim").status).toBe("empty");
        expect(getSandboxPlan(null, rule, "prelim")).toMatchObject({
            status: "required",
            required: 90,
        });
    });
});

describe("requiredScore", () => {
    it("converts a percentage to a raw score, rounded up and capped at maxScore", () => {
        expect(requiredScore(84.04, 50)).toBe(42.02);
        expect(requiredScore(100, 20)).toBe(20);
        expect(requiredScore(120, 50)).toBe(50);
        expect(requiredScore(50, "40")).toBe(20);
        expect(requiredScore(33.33, 30)).toBe(10);
    });

    it("is null without a percentage or a usable maxScore", () => {
        expect(requiredScore(null, 20)).toBeNull();
        expect(requiredScore(50, 0)).toBeNull();
        expect(requiredScore(50, null)).toBeNull();
        expect(requiredScore(50, "x")).toBeNull();
    });
});

describe("updateSandboxSettings", () => {
    it("saves a sandbox target for one term and keeps everything else", () => {
        const record = makeMixedRecord();
        const updated = updateSandboxSettings(record, "prelim", { sandboxDesiredFinalGrade: 85 });
        expect(updated.targetGradeSandbox).toEqual({
            desiredFinalGrade: 90,
            terms: { prelim: { sandboxDesiredFinalGrade: 85, criteria: {} } },
        });
        expect(updated.grades).toBe(record.grades);
        expect(record.targetGradeSandbox).toEqual({ desiredFinalGrade: 90 });
    });

    it("merges criterion settings with the saved ones", () => {
        const record = withTermSettings(makeMixedRecord(), {
            desiredFinalGrade: 88,
            criteria: { AT: { upcoming: 2, expected: 70 }, TLA: { upcoming: 1 } },
        });
        const updated = updateSandboxSettings(record, "prelim", {
            criteria: { AT: { expected: null }, Exam: { upcoming: 3 } },
        });
        expect(updated.targetGradeSandbox.terms.prelim).toEqual({
            desiredFinalGrade: 88,
            criteria: {
                AT: { upcoming: 2, expected: null },
                TLA: { upcoming: 1 },
                Exam: { upcoming: 3 },
            },
        });
    });

    it("keeps the other terms", () => {
        const record = withTermSettings(
            makeMixedRecord(),
            { sandboxDesiredFinalGrade: 70 },
            "midterm",
        );
        const updated = updateSandboxSettings(record, "prelim", { sandboxDesiredFinalGrade: 85 });
        expect(updated.targetGradeSandbox.terms.midterm).toEqual({ sandboxDesiredFinalGrade: 70 });
    });
});

// Draft scores (the approved B9 fix): stored per term, used only by the sandbox.
describe("setDraftScore", () => {
    it("stores the typed text for one task and keeps the other settings", () => {
        const record = withTermSettings(makeMixedRecord(), {
            criteria: { AT: { upcoming: 2 } },
            draftScores: { e1: "70" },
        });
        const next = setDraftScore(record, "prelim", "t2", "30");
        expect(next.targetGradeSandbox.terms.prelim).toEqual({
            criteria: { AT: { upcoming: 2 } },
            draftScores: { e1: "70", t2: "30" },
        });
        expect(next.targetGradeSandbox.desiredFinalGrade).toBe(90);
        expect(next.grades).toBe(record.grades);
    });

    it("stores a cleared box as an empty string", () => {
        const next = setDraftScore(makeMixedRecord(), "midterm", "a2", "");
        expect(next.targetGradeSandbox.terms).toEqual({ midterm: { draftScores: { a2: "" } } });
    });
});

describe("withDraftScores", () => {
    const drafted = (drafts, term = "prelim") =>
        withDraftScores(withTermSettings(makeMixedRecord(), { draftScores: drafts }, term), term);
    const task = (record, criterionId, id) =>
        record.grades.prelim[criterionId].find((item) => item.id === id);

    it("returns the same record when the term has no drafts", () => {
        const record = makeMixedRecord();
        expect(withDraftScores(record, "prelim")).toBe(record);
        const empty = withTermSettings(record, { draftScores: {} });
        expect(withDraftScores(empty, "prelim")).toBe(empty);
    });

    it("puts each draft in place of the self-reported score", () => {
        const record = drafted({ t2: "30", a3: "8" });
        expect(task(record, "TLA", "t2").studentReportedScore).toBe("30");
        expect(task(record, "AT", "a3").studentReportedScore).toBe("8");
        expect(task(record, "AT", "a2").studentReportedScore).toBe(45);
    });

    it("marks drafted tasks so the chart can draw them after the real scores", () => {
        const record = drafted({ t2: "30" });
        expect(task(record, "TLA", "t2").isDraftScore).toBe(true);
        expect(task(record, "AT", "a2")).not.toHaveProperty("isDraftScore");
    });

    it("keeps official tasks as they are", () => {
        const record = drafted({ a1: "1", t1: "1" });
        expect(task(record, "AT", "a1")).toEqual(makeMixedRecord().grades.prelim.AT[0]);
        expect(task(record, "TLA", "t1")).toEqual(makeMixedRecord().grades.prelim.TLA[0]);
    });

    it("treats an empty draft as no score in the plan", () => {
        const plan = getSandboxPlan(drafted({ a3: "" }), rule, "prelim", 90);
        const at = plan.criteria.find((criterion) => criterion.id === "AT");
        expect(at.scoredCount).toBe(2);
        expect(at.openTasks).toBe(1);
    });

    it("changes only this term and never the stored record", () => {
        const source = withTermSettings(makeMixedRecord(), { draftScores: { t2: "30" } });
        const before = structuredClone(source);
        const record = withDraftScores(source, "prelim");
        expect(source).toEqual(before);
        expect(record.grades.midterm).toBe(source.grades.midterm);
        expect(withDraftScores(source, "midterm")).toBe(source);
    });

    it("handles an exam stored as a single task object", () => {
        const record = withTermSettings(makeMixedRecord(), { draftScores: { e1: "70" } });
        record.grades.prelim.Exam = makeTask("e1", 100);
        expect(withDraftScores(record, "prelim").grades.prelim.Exam.studentReportedScore).toBe(
            "70",
        );
    });
});

describe("toUpcomingCount", () => {
    it("rounds to a whole number from 0 to 20", () => {
        expect(toUpcomingCount("3")).toBe(3);
        expect(toUpcomingCount("2.6")).toBe(3);
        expect(toUpcomingCount("25")).toBe(20);
        expect(toUpcomingCount("-4")).toBe(0);
    });

    it("counts empty or invalid text as 0", () => {
        expect(toUpcomingCount("")).toBe(0);
        expect(toUpcomingCount("abc")).toBe(0);
    });
});

describe("withoutPlanSettings", () => {
    const settings = {
        desiredFinalGrade: 85,
        sandboxDesiredFinalGrade: 95,
        criteria: { AT: { upcoming: 3, expected: 80 } },
        draftScores: { a: "10" },
        upcomingAT: 2,
        upcomingTLA: 4,
        expectedExamScore: 70,
    };

    it("leaves out one term's drafts, counts and expected percentages, and keeps the targets", () => {
        const record = {
            targetGradeSandbox: {
                desiredFinalGrade: 90,
                terms: { prelim: settings, midterm: settings },
            },
        };
        const before = structuredClone(record);
        const plain = withoutPlanSettings(record, "prelim");
        expect(plain.targetGradeSandbox).toEqual({
            desiredFinalGrade: 90,
            terms: {
                prelim: { desiredFinalGrade: 85, sandboxDesiredFinalGrade: 95 },
                midterm: settings,
            },
        });
        expect(record).toEqual(before);
    });

    it("leaves a record without a plan as it is", () => {
        expect(withoutPlanSettings({ grades: {} }, "prelim")).toEqual({ grades: {} });
        const other = { targetGradeSandbox: { terms: { midterm: settings } } };
        expect(withoutPlanSettings(other, "prelim")).toEqual(other);
    });
});

// The plan for the whole course (spec/grading-rules.md §4, T-JM-193).
describe("getCoursePlan", () => {
    const TERMS = getClassTerms();
    // Every criterion scored, so nothing is left in the term.
    const doneTerm = (grade) => ({
        AT: [makeTask("a", 100, grade)],
        TLA: [makeTask("t", 100, grade)],
        Exam: [makeTask("e", 100, grade)],
    });
    const none = { AT: [], TLA: [], Exam: [] };
    const recordWith = (grades, terms = {}) => ({ grades, targetGradeSandbox: { terms } });
    const withSettings = (settings) => ({ ...rule, settings });
    const planFor = (grades, goal, { terms, settings } = {}) =>
        getCoursePlan(
            recordWith({ prelim: none, midterm: none, finals: none, ...grades }, terms),
            settings ? withSettings(settings) : rule,
            goal,
            TERMS,
        );

    it("needs the same average on every open term", () => {
        const plan = planFor({ prelim: doneTerm(80) }, 85);
        // (3 × 85 − 80) / 2
        expect(plan).toMatchObject({ goal: 85, status: "required", required: 87.5 });
        expect(plan.terms).toMatchObject([
            { key: "prelim", label: "Prelim", done: true, short: false },
            { key: "midterm", label: "Midterm", done: false, grade: null, short: false },
            { key: "finals", label: "Finals", done: false, grade: null, short: false },
        ]);
        expect(plan.terms.map((term) => term.required)).toEqual([null, 87.5, 87.5]);
        expect(plan.terms[0].grade).toBeCloseTo(80, 10);
    });

    it("rounds the average up to 2 decimals, so scoring it reaches the goal", () => {
        const plan = planFor({ prelim: doneTerm(80), midterm: doneTerm(81) }, 75.004);
        // 3 × 75.004 − 161 = 64.012
        expect(plan.required).toBe(64.02);
    });

    it("starts from the whole goal when no term has a score", () => {
        expect(planFor({}, 75)).toMatchObject({ status: "required", required: 75 });
    });

    it("a term with some scores is open, with its grade so far", () => {
        const plan = planFor({ prelim: { ...none, AT: [makeTask("a", 100, null, 60)] } }, 75);
        expect(plan.terms[0]).toMatchObject({ done: false });
        expect(plan.terms[0].grade).toBeCloseTo(60, 10);
        expect(plan.required).toBe(75);
    });

    // AT is 49% of the term, so with this AT score it ends at 51 + 0.49 × score
    // at most.
    const cappedTerm = (score, maxScore = 100) => ({
        ...none,
        AT: [makeTask("a", maxScore, score)],
    });

    it("a term that can't reach the average needs its most, and the others make up for it", () => {
        const plan = planFor({ prelim: doneTerm(80), midterm: cappedTerm(0) }, 75);
        // The average is (225 − 80) / 2 = 72.5, and Midterm ends at 51 at most:
        // Finals needs 225 − 80 − 51.
        expect(plan).toMatchObject({ status: "required", required: 94 });
        expect(plan.terms.map((term) => term.required)).toEqual([null, 51, 94]);
        expect(plan.terms.map((term) => term.short)).toEqual([false, true, false]);
        expect(plan.terms[1].best).toBeCloseTo(51, 10);
    });

    it("the terms that can reach it share what is left", () => {
        const plan = planFor({ prelim: cappedTerm(0) }, 70);
        // (210 − 51) / 2
        expect(plan.required).toBe(79.5);
        expect(plan.terms.map((term) => term.required)).toEqual([51, 79.5, 79.5]);
    });

    it("works it out again when the new average is too high for another term", () => {
        const plan = planFor({ prelim: cappedTerm(0), midterm: cappedTerm(60) }, 75);
        // Midterm can reach 75, but not (225 − 51) / 2 = 87: it ends at 80.4 at most.
        expect(plan.terms.map((term) => term.short)).toEqual([true, true, false]);
        expect(plan.terms.map((term) => term.required)).toEqual([51, 80.4, 93.6]);
        expect(plan.required).toBe(93.6);
    });

    it("rounds a term's most down, so it can be reached", () => {
        const plan = planFor({ prelim: doneTerm(80), midterm: cappedTerm(1, 3) }, 75);
        // Midterm ends at 67.333… at most, and Finals needs 77.666…
        expect(plan.terms.map((term) => term.required)).toEqual([null, 67.33, 77.67]);
    });

    it("needs full marks everywhere for the highest final grade that is left", () => {
        const plan = planFor({ prelim: doneTerm(80), midterm: cappedTerm(0) }, 77);
        expect(plan.status).toBe("required");
        expect(plan.terms.map((term) => term.required)).toEqual([null, 51, 100]);
    });

    it('status "reached": the lowest final grade is already enough', () => {
        const plan = planFor({ prelim: doneTerm(100), midterm: doneTerm(95) }, 65);
        expect(plan).toMatchObject({ status: "reached", required: null });
        expect(plan.terms.map((term) => term.required)).toEqual([null, null, null]);
        expect(planFor({ prelim: doneTerm(100), midterm: doneTerm(95) }, 65.01).status).toBe(
            "required",
        );
    });

    it('status "impossible": gives the highest final grade that is left', () => {
        const plan = planFor({ prelim: doneTerm(50), midterm: doneTerm(60) }, 75);
        expect(plan).toMatchObject({ status: "impossible", required: null });
        expect(plan.best).toBeCloseTo(70, 10);
        expect(planFor({ prelim: doneTerm(50), midterm: doneTerm(60) }, 70)).toMatchObject({
            status: "required",
            required: 100,
        });
    });

    it('status "complete": the final grade, reached or not', () => {
        const grades = { prelim: doneTerm(80), midterm: doneTerm(85), finals: doneTerm(87) };
        const plan = planFor(grades, 90);
        expect(plan).toMatchObject({ status: "complete", required: null });
        expect(plan.final).toBeCloseTo(84, 10);
    });

    it("uses each term's own plan: draft scores, upcoming tasks and expected percentages", () => {
        const midterm = { ...none, AT: [makeTask("a", 100, null, 50)] };
        const settings = {
            midterm: {
                draftScores: { a: "90" },
                criteria: { TLA: { expected: 90 }, Exam: { expected: 90 } },
            },
        };
        const plan = planFor({ prelim: doneTerm(80), midterm }, 85, { terms: settings });
        expect(plan.terms[1].done).toBe(true);
        expect(plan.terms[1].grade).toBeCloseTo(90, 10);
        // 3 × 85 − 80 − 90
        expect(plan.required).toBe(85);

        settings.midterm.criteria.AT = { upcoming: 1 };
        const open = planFor({ prelim: doneTerm(80), midterm }, 85, { terms: settings });
        expect(open.terms[1].done).toBe(false);
        expect(open.terms[1].grade).toBeCloseTo(90, 10);
    });

    it("a term with nothing to plan is open, from 0 to 100", () => {
        const empty = { AT: { upcoming: 0 }, TLA: { upcoming: 0 }, Exam: { upcoming: 0 } };
        const terms = { finals: { criteria: empty } };
        const grades = { prelim: doneTerm(80), midterm: doneTerm(80) };
        expect(planFor(grades, 75, { terms })).toMatchObject({ status: "required", required: 65 });
        const beyond = planFor(grades, 90, { terms });
        expect(beyond.status).toBe("impossible");
        expect(beyond.best).toBeCloseTo(260 / 3, 10);
    });

    it("whole-number rounding needs half a point less than the goal", () => {
        const settings = { rounding: "whole" };
        const grades = { prelim: doneTerm(80), midterm: doneTerm(80) };
        // 3 × 74.5 − 160
        expect(planFor(grades, 75, { settings })).toMatchObject({
            status: "required",
            required: 63.5,
        });
        // The highest is (160 + 100) / 3 = 86.67, which rounds to 87.
        expect(planFor(grades, 87, { settings }).status).toBe("required");
        expect(planFor(grades, 88, { settings })).toMatchObject({ status: "impossible", best: 87 });
    });

    it("follows the rule's conversion", () => {
        const linear = { conversion: "linear", conversionBase: 50 };
        // Every score of 60 becomes 80, and an open term ends at 50 at least.
        const grades = { prelim: doneTerm(60), midterm: doneTerm(60) };
        const plan = planFor(grades, 75, { settings: linear });
        expect(plan.terms[0].grade).toBeCloseTo(80, 10);
        expect(plan).toMatchObject({ status: "required", required: 65 });
        expect(planFor(grades, 70, { settings: linear }).status).toBe("reached");

        const empty = { AT: { upcoming: 0 }, TLA: { upcoming: 0 }, Exam: { upcoming: 0 } };
        const terms = { finals: { criteria: empty } };
        expect(planFor(grades, 70, { settings: linear, terms }).status).toBe("reached");
    });

    it("counts only the class's own terms", () => {
        const record = recordWith({ prelim: doneTerm(80), finals: doneTerm(0) });
        const plan = getCoursePlan(record, rule, 90, getClassTerms("whole-course"));
        expect(plan).toMatchObject({ status: "complete" });
        expect(plan.terms).toHaveLength(1);
        expect(plan.final).toBeCloseTo(80, 10);
    });
});

describe("getCoursePlan with released terms", () => {
    const TERMS = getClassTerms();
    const nothing = { Labs: [], Exam: [] };
    const planFor = (record, goal) => getCoursePlan(record, record.rule, goal, TERMS);
    const required = (plan) => plan.terms.map((term) => term.required);

    it("counts a released term as done with its official grade", () => {
        const record = makeTermsEnrolment(undefined, { finals: nothing });
        const plan = planFor(record, 88);
        expect(plan.required).toBe(86);
        expect(plan.terms.map((term) => term.done)).toEqual([true, true, false]);
        expect(plan.terms[0].grade).toBeCloseTo(86.4);
        expect(plan.terms[1].grade).toBeCloseTo(91.6);
    });

    it("ignores a released term's drafts, upcoming tasks and expected percentages", () => {
        const midterm = {
            Labs: [makeTask("m1", 100, 90), makeTask("m3", 100)],
            Exam: [makeTask("m2", 100, 94)],
        };
        const record = makeTermsEnrolment(undefined, { midterm, finals: nothing });
        record.targetGradeSandbox = {
            terms: {
                midterm: {
                    draftScores: { m3: "100" },
                    criteria: { Exam: { upcoming: 2, expected: 100 } },
                },
            },
        };
        const plan = planFor(record, 88);
        expect(plan.required).toBe(86);
        expect(plan.terms[1]).toMatchObject({ done: true, short: false });
        expect(plan.terms[1].grade).toBeCloseTo(91.6);
    });

    it("leaves a released term without an official grade out of the average", () => {
        const record = makeTermsEnrolment(
            { prelim: "finalized", midterm: "finalized" },
            { midterm: { Labs: [makeTask("m1", 100, null, 90)], Exam: [] }, finals: nothing },
        );
        const plan = planFor(record, 88);
        expect(plan.required).toBe(89.6);
        expect(plan.terms[1]).toMatchObject({ done: true, grade: null, required: null });
    });

    const stuck = { Labs: [makeTask("m1", 100, 0)], Exam: [makeTask("m2", 100)] };

    it("works out what the open terms make up for from the official grade", () => {
        const record = makeTermsEnrolment(
            { prelim: "finalized" },
            { midterm: stuck, finals: nothing },
        );
        const plan = planFor(record, 75);
        expect(required(plan)).toEqual([null, 40, 98.6]);
        expect(plan.terms.map((term) => term.short)).toEqual([false, true, false]);
    });

    it("counts two terms when a finalized one has no grade", () => {
        const record = makeTermsEnrolment(
            { prelim: "finalized" },
            { prelim: nothing, midterm: stuck, finals: nothing },
        );
        expect(required(planFor(record, 65))).toEqual([null, 40, 90]);
    });

    it("has no final grade when every term is released without one", () => {
        const record = makeTermsEnrolment(
            { prelim: "finalized", midterm: "finalized", finals: "finalized" },
            { prelim: nothing, midterm: nothing, finals: nothing },
        );
        expect(planFor(record, 75)).toMatchObject({ final: null, best: null });
    });
});

describe("getCoursePlan in a one-period class", () => {
    it.each([
        ["entering", 88],
        ["under_review", 86.4],
    ])("finishes on its one term while %s", (status, grade) => {
        for (const record of makeOnePeriodEnrolments(status)) {
            const terms = getClassTerms("whole-course");
            const plan = getCoursePlan(record, record.rule, 75, terms);
            expect(plan).toMatchObject({ status: "complete", required: null });
            expect(plan.final).toBeCloseTo(grade);
            expect(plan.terms).toHaveLength(1);
            expect(plan.terms[0]).toMatchObject({ key: "prelim", done: true });
            expect(plan.terms[0].grade).toBeCloseTo(grade);
        }
    });
});
