// The grade, status and next step Simple view shows (F29).
import { describe, expect, it } from "vitest";
import { getNextStep, getShownGrade, getShownStatus } from "./simpleView.js";

const DESCRIPTORS = [
    { min: 0, label: "Emerging" },
    { min: 65, label: "Developing" },
    { min: 75, label: "Connecting" },
    { min: 80, label: "Benchmarking" },
];

const official = (score) => ({ id: 1, title: "Quiz 1", maxScore: 100, officialScore: score });
const mine = (score) => ({ id: 2, title: "Quiz 2", maxScore: 100, studentReportedScore: score });

let nextId = 1;

// One criterion worth everything, so a term's grade is its tasks' average.
function subject({ name = "Ethics", prelim = [], midterm = [], status, canEdit, settings } = {}) {
    return {
        id: nextId++,
        ...(canEdit === undefined ? {} : { canEdit }),
        class: { subjectName: name, gradeStatus: status ?? "entering", gradingPeriods: null },
        rule: {
            id: 1,
            criteria: [{ id: "all", name: "Tasks", weight: 1, children: [] }],
            effectiveMultipliers: { all: 1 },
            settings: settings ?? null,
        },
        grades: { prelim: { all: prelim }, midterm: { all: midterm }, finals: {} },
    };
}

describe("getShownGrade and getShownStatus", () => {
    it("shows the student's own scores for a subject with no teacher's grade", () => {
        const own = subject({ prelim: [mine(80)] });
        expect(getShownGrade(own)).toEqual({ grade: 80, source: "mine" });
        expect(getShownStatus(own)).toEqual({ key: "passing", schoolLabel: null });
    });

    it("shows the teacher's grade and its status, whatever the expected one is", () => {
        const both = subject({ prelim: [official(72.4), mine(87.6)] });
        expect(getShownGrade(both)).toEqual({ grade: 72.4, source: "teacher" });
        expect(getShownStatus(both).key).toBe("below");
        expect(getShownGrade(both, "prelim")).toEqual({ grade: 72.4, source: "teacher" });
    });

    it("reads one term at a time", () => {
        const terms = subject({ prelim: [official(90)], midterm: [mine(70)] });
        expect(getShownGrade(terms, "midterm")).toEqual({ grade: 70, source: "mine" });
        expect(getShownStatus(terms, "midterm").key).toBe("below");
        expect(getShownGrade(terms, "finals")).toEqual({ grade: null, source: null });
    });

    it("never shows the student's own once the grades are released", () => {
        for (const status of ["under_review", "finalized"]) {
            const released = subject({ prelim: [mine(80)], status });
            expect(getShownGrade(released)).toEqual({ grade: null, source: null });
            expect(getShownStatus(released).key).toBe("none");
        }
    });

    it("has no grade to show without a score", () => {
        expect(getShownGrade(subject({ prelim: [official(null)] }))).toEqual({
            grade: null,
            source: null,
        });
        expect(getShownStatus(subject()).key).toBe("none");
    });

    // Such a rule's official grade is a number before the teacher enters anything.
    it("has no teacher's grade before the teacher's first score, with empty tasks as zero", () => {
        const settings = { emptyTasks: "zero", conversion: "linear", conversionBase: 40 };
        const waiting = subject({ prelim: [official(null)], settings });
        expect(getShownGrade(waiting)).toEqual({ grade: null, source: null });
        expect(getShownGrade(waiting, "prelim")).toEqual({ grade: null, source: null });

        const started = subject({ prelim: [official(null), official(100)], settings });
        expect(getShownGrade(started)).toEqual({ grade: 70, source: "teacher" });

        // Released, the final grade is what the rule says.
        const released = subject({ prelim: [official(null)], settings, status: "finalized" });
        expect(getShownGrade(released)).toEqual({ grade: 40, source: "teacher" });
    });

    it("adds the school's own word when the rule has descriptors", () => {
        const deped = subject({ prelim: [official(78)], settings: { descriptors: DESCRIPTORS } });
        expect(getShownStatus(deped)).toEqual({ key: "passing", schoolLabel: "Connecting" });
        const empty = subject({ settings: { descriptors: DESCRIPTORS } });
        expect(getShownStatus(empty)).toEqual({ key: "none", schoolLabel: null });
    });
});

describe("getNextStep", () => {
    const passing = () => subject({ name: "Math", prelim: [official(90)] });
    const below = (name = "Ethics", score = 70) => subject({ name, prelim: [official(score)] });
    const empty = () => subject({ name: "Science" });
    const review = () =>
        subject({ name: "Filipino", prelim: [official(60)], status: "under_review" });
    const closed = (score = 60) =>
        subject({
            name: "Art",
            prelim: [official(score)],
            status: "finalized",
            canEdit: false,
        });
    const step = (kind, enrolment = null) => ({
        kind,
        enrolmentId: enrolment?.id ?? null,
        subjectName: enrolment?.class.subjectName ?? null,
    });

    it("asks for a first subject", () => {
        expect(getNextStep([])).toEqual(step("addSubject"));
    });

    it("sends the student to check a grade under review, before one that needs help", () => {
        const waiting = review();
        expect(getNextStep([below(), waiting])).toEqual(step("checkGrade", waiting));
    });

    it("picks the lowest grade below passing", () => {
        const lowest = below("AP", 60);
        expect(getNextStep([below(), lowest, passing()])).toEqual(step("needsHelp", lowest));
    });

    it("never asks for help with a closed subject", () => {
        expect(getNextStep([closed(), passing()])).toEqual(step("planGoal"));
    });

    it("asks for a first score when no subject has one", () => {
        const first = empty();
        expect(getNextStep([first, empty()])).toEqual(step("addScore", first));
    });

    it("needs help before a first score elsewhere", () => {
        const low = below();
        expect(getNextStep([empty(), low])).toEqual(step("needsHelp", low));
    });

    it("says all done when every subject is closed, with or without scores", () => {
        expect(getNextStep([closed(90), closed()])).toEqual(step("done"));
        const unscored = subject({ canEdit: false });
        expect(getNextStep([unscored])).toEqual(step("done"));
    });

    it("plans a goal otherwise", () => {
        expect(getNextStep([passing(), empty()])).toEqual(step("planGoal"));
        expect(getNextStep([closed(90), passing()])).toEqual(step("planGoal"));
    });
});
