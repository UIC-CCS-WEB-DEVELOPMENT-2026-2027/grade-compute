import { describe, expect, it } from "vitest";
import {
    makeOnePeriodEnrolments,
    makeTermsEnrolment,
    toApiEnrolments,
    withGradeStatus,
} from "@/test/apiFixtures.js";
import { makeMixedRecord, makeSeedDb, makeStandardRule, makeTask } from "@/test/fixtures.js";
import {
    calculateComparedTermGrade,
    calculateOfficialFinalGrade,
    calculateOfficialGrade,
    calculateUnofficialFinalGrade,
    calculateUnofficialGrade,
} from "./grades.js";
import { getGradeGap, getReviewItems, hasOwnScores } from "./review.js";

const SETTINGS = {
    default: null,
    "empty tasks as zero": { emptyTasks: "zero" },
    "rounded grades": { rounding: "whole" },
    "a linear base": { conversion: "linear", conversionBase: 40 },
    "a conversion table": {
        conversion: "table",
        conversionTable: [
            { min: 0, grade: 60 },
            { min: 60, grade: 80 },
            { min: 83, grade: 91 },
            { min: 86, grade: 98 },
        ],
    },
};

function subject(prelim, settings = null) {
    return {
        rule: { ...makeStandardRule(), settings },
        grades: { prelim, midterm: {}, finals: {} },
    };
}

// Official and own scores that differ, a missing one and a custom task.
const mixed = (settings) =>
    subject(
        {
            AT: [
                makeTask(1, 50, 41, 45, { title: "Quiz 1" }),
                makeTask(2, 20, null, 18, { title: "Quiz 2" }),
                makeTask(3, 10, null, 10, { title: "Practice", isCustomTask: true }),
                makeTask(4, 10, 8, 8, { title: "Same" }),
                makeTask(5, 10, 9, null, { title: "Official only" }),
                makeTask(6, 10, null, null, { title: "Empty" }),
            ],
            Exam: [makeTask(7, 100, 78, 80, { title: "Prelim Exam" })],
        },
        settings,
    );

describe("calculateComparedTermGrade", () => {
    const seed = toApiEnrolments(makeSeedDb());

    it("is the expected grade with official scores first, and the official one with nothing else", () => {
        for (const record of [...seed, { ...makeMixedRecord(), rule: makeStandardRule() }]) {
            const compared = (counts) =>
                calculateComparedTermGrade(record, "prelim", record.rule, counts);
            expect(compared({ preferOwn: false, ownScores: true, customTasks: true })).toBe(
                calculateUnofficialGrade(record, "prelim", record.rule),
            );
            expect(compared({ preferOwn: false, ownScores: false, customTasks: false })).toBe(
                calculateOfficialGrade(record, "prelim", record.rule),
            );
        }
    });

    it("keeps the custom tasks' scores when only the other own scores are left out", () => {
        const record = subject({
            AT: [makeTask(1, 10, 8, 2), makeTask(2, 10, null, 10, { isCustomTask: true })],
        });
        expect(
            calculateComparedTermGrade(record, "prelim", record.rule, {
                preferOwn: false,
                ownScores: false,
                customTasks: true,
            }),
        ).toBe(90);
    });
});

describe("getGradeGap", () => {
    it.each(Object.entries(SETTINGS))("adds up to the official grade with %s", (_, settings) => {
        const record = mixed(settings);
        const gap = getGradeGap(record, "prelim");
        expect(gap.own + gap.differences + gap.missing + gap.ownTasks).toBeCloseTo(gap.official, 9);
        expect(gap.official).toBeCloseTo(calculateOfficialFinalGrade(record, record.rule), 2);
    });

    it("splits the difference by where it comes from", () => {
        // Own: (90 + 90) / 2 = 90; official Quiz 1 first: (80 + 90) / 2 = 85;
        // without Quiz 2: 80.
        const record = subject({ AT: [makeTask(1, 50, 40, 45), makeTask(2, 20, null, 18)] });
        expect(getGradeGap(record, "prelim")).toEqual({
            own: 90,
            differences: -5,
            missing: -5,
            ownTasks: 0,
            official: 80,
        });
    });

    it("adds up in the two decimals the app shows", () => {
        const record = subject({
            AT: [
                makeTask(1, 30, 17, 19),
                makeTask(2, 70, null, 51),
                makeTask(3, 9, null, 7, { isCustomTask: true }),
            ],
        });
        const gap = getGradeGap(record, "prelim");
        for (const value of Object.values(gap)) expect(value).toBe(Number(value.toFixed(2)));
    });

    it("is null when only the rule's zeros make the official grade", () => {
        const record = subject({ AT: [makeTask(1, 10)] }, { emptyTasks: "zero" });
        expect(calculateOfficialFinalGrade(record, record.rule)).toBe(0);
        expect(getGradeGap(record, "prelim")).toBeNull();
        expect(getReviewItems(record, "prelim")).toEqual([]);
    });

    it("is null when the student entered no scores of their own", () => {
        const official = makeTask(1, 50, 40);
        expect(getGradeGap(subject({ AT: [official] }), "prelim")).toBeNull();
        // An own task without a score, or a score that no longer counts, is nothing to compare.
        const unscored = makeTask(2, 10, null, null, { isCustomTask: true });
        expect(getGradeGap(subject({ AT: [official, unscored] }), "prelim")).toBeNull();
        expect(
            getGradeGap(subject({ AT: [official], Gone: [makeTask(3, 10, null, 9)] }), "prelim"),
        ).toBeNull();
        expect(getGradeGap(subject({ AT: [makeTask(1, 50, 40, 0)] }), "prelim")).not.toBeNull();
    });

    it("is null without an official grade, or with no scores", () => {
        expect(getGradeGap(subject({ AT: [makeTask(1, 10, null, 8)] }), "prelim")).toBeNull();
        expect(getGradeGap(subject({ AT: [makeTask(1, 10)] }), "prelim")).toBeNull();
        expect(getGradeGap({ rule: null, grades: {} }, "prelim")).toBeNull();
    });
});

describe("getReviewItems", () => {
    it("lists the tasks whose official score is missing or differs, the largest effect first", () => {
        const items = getReviewItems(mixed(), "prelim");
        expect(items.map((item) => [item.title, item.kind])).toEqual([
            // AT goes from 84 to 86.67, to 85.5, and the Exam from 78 to 80.
            ["Quiz 1", "different"],
            ["Quiz 2", "missing"],
            ["Prelim Exam", "different"],
        ]);
        expect(items[0]).toMatchObject({
            taskId: 1,
            termKey: "prelim",
            ownScore: 45,
            officialScore: 41,
            maxScore: 50,
        });
        expect(items[1]).toMatchObject({ ownScore: 18, officialScore: null });
    });

    it("works out how far the official final grade would move", () => {
        // 80 with Quiz 1 alone; with the missing 90 it would be 85.
        const record = subject({ AT: [makeTask(1, 50, 40, 40), makeTask(2, 20, null, 18)] });
        expect(getReviewItems(record, "prelim")).toMatchObject([{ taskId: 2, effect: 5 }]);
    });

    it("puts a missing score before a different one with the same effect", () => {
        // Counted as zero, so either task's own score adds the same.
        const record = subject(
            { AT: [makeTask(1, 10, 0, 6), makeTask(2, 10, null, 6)] },
            { emptyTasks: "zero" },
        );
        const items = getReviewItems(record, "prelim");
        expect(items.map((item) => item.effect)).toEqual([30, 30]);
        expect(items.map((item) => item.kind)).toEqual(["missing", "different"]);
    });

    it("orders a lower own score by how much it moves the grade, not which way", () => {
        const record = subject({
            AT: [makeTask(1, 10, 8, 9), makeTask(2, 10, 9, 4)],
        });
        expect(getReviewItems(record, "prelim").map((item) => [item.taskId, item.effect])).toEqual([
            [2, -25],
            [1, 5],
        ]);
    });

    it("leaves out tasks of criteria the rule no longer has", () => {
        const record = subject({
            AT: [makeTask(1, 10, 8, 8)],
            Gone: [makeTask(2, 10, null, 9)],
        });
        expect(getReviewItems(record, "prelim")).toEqual([]);
    });

    it("is empty when there is no official grade to compare with", () => {
        expect(getReviewItems(subject({ AT: [makeTask(1, 10, null, 8)] }), "prelim")).toEqual([]);
    });

    it("works on a subject as the API returns it", () => {
        const [enrolment] = toApiEnrolments(makeSeedDb());
        expect(() =>
            getReviewItems(withGradeStatus(enrolment, "under_review"), "prelim"),
        ).not.toThrow();
    });
});

describe("the review of one term", () => {
    const record = makeTermsEnrolment();

    it("compares the term's grades", () => {
        expect(getGradeGap(record, "prelim")).toEqual({
            own: 88,
            differences: 0,
            missing: 0,
            ownTasks: -1.6,
            official: 86.4,
        });
        expect(getReviewItems(record, "prelim")).toEqual([]);
    });

    it("leaves the other terms' scores out", () => {
        const other = makeTermsEnrolment(undefined, {
            finals: { Labs: [makeTask("f1", 50, 10, 50)], Exam: [] },
        });
        expect(getGradeGap(other, "prelim")).toEqual(getGradeGap(record, "prelim"));
        expect(getReviewItems(other, "prelim")).toEqual([]);
    });

    it("lists the term's tasks, by how far the term's grade would move", () => {
        const midterm = {
            Labs: [makeTask("m1", 100, 80, 90, { title: "Lab 2" })],
            Exam: [makeTask("m2", 100, 94)],
        };
        const other = makeTermsEnrolment(undefined, { midterm });
        const official = calculateOfficialGrade(other, "midterm", other.rule);
        expect(official).toBeCloseTo(85.6);
        expect(getReviewItems(other, "midterm")).toEqual([
            expect.objectContaining({ taskId: "m1", termKey: "midterm", effect: 6 }),
        ]);
    });

    it("knows where the student entered scores", () => {
        expect(hasOwnScores(record, "prelim")).toBe(true);
        expect(hasOwnScores(record, "midterm")).toBe(false);
        expect(getGradeGap(record, "midterm")).toBeNull();
    });

    it("has nothing to compare in a finalized term without official scores", () => {
        const late = makeTermsEnrolment(undefined, {
            prelim: { Labs: [makeTask("p1", 100, null, 90)], Exam: [] },
        });
        const { rule } = late;
        expect(calculateUnofficialFinalGrade(late, rule)).toBeCloseTo(88.4);
        expect(calculateOfficialFinalGrade(late, rule)).toBeCloseTo(86.6);
        expect(getGradeGap(late, "prelim")).toBeNull();
        expect(getReviewItems(late, "prelim")).toEqual([]);
    });
});

describe("the review in a one-period class", () => {
    it.each(["entering", "under_review"])("is about its one term, %s", (status) => {
        for (const record of makeOnePeriodEnrolments(status)) {
            expect(getGradeGap(record, "prelim")).toMatchObject({ own: 88, official: 86.4 });
        }
    });
});
