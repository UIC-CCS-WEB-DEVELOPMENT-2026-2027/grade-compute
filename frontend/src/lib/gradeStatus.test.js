// What a student sees by the class's grade status (F27, T-JM-121).
import { describe, expect, it } from "vitest";
import { makeApiEnrolments, withGradeStatus, withTermGrades } from "@/test/apiFixtures.js";
import {
    canPlan,
    getClosedMessage,
    getGradeStage,
    getStageLabel,
    getPlanTerms,
    getTermGrade,
    isAnyTermReleased,
    SEMESTER_ENDED_MESSAGE,
    showsExpected,
    SUBJECT_FINALIZED_MESSAGE,
    getTermStages,
} from "./gradeStatus.js";

const [enrolment] = makeApiEnrolments();

describe("getGradeStage", () => {
    it.each([
        ["entering", "entering", true],
        ["under_review", "review", false],
        ["finalized", "final", false],
    ])("reads %s as %s", (status, stage, expected) => {
        const subject = withGradeStatus(enrolment, status);
        expect(getGradeStage(subject)).toBe(stage);
        expect(showsExpected(subject)).toBe(expected);
    });

    it("is entering for a subject that says nothing about it", () => {
        expect(getGradeStage({ class: {} })).toBe("entering");
        expect(getGradeStage(undefined)).toBe("entering");
    });
});

describe("getStageLabel", () => {
    it("says a released stage in words, and nothing while entering", () => {
        expect(getStageLabel("review")).toBe("Under review");
        expect(getStageLabel("final")).toBe("Finalized");
        expect(getStageLabel("entering")).toBeNull();
    });
});

describe("getClosedMessage", () => {
    it("is null while the student can change the subject", () => {
        expect(getClosedMessage(enrolment)).toBeNull();
        expect(getClosedMessage(withGradeStatus(enrolment, "under_review"))).toBeNull();
    });

    it("says why the student can't", () => {
        expect(getClosedMessage(withGradeStatus(enrolment, "finalized"))).toBe(
            SUBJECT_FINALIZED_MESSAGE,
        );
        ["entering", "under_review"].forEach((status) =>
            expect(getClosedMessage(withGradeStatus(enrolment, status, { canEdit: false }))).toBe(
                SEMESTER_ENDED_MESSAGE,
            ),
        );
    });
});

describe("canPlan", () => {
    it("is only while scores are being entered and the subject is open", () => {
        expect(canPlan(enrolment)).toBe(true);
        expect(canPlan(withGradeStatus(enrolment, "entering", { canEdit: false }))).toBe(false);
        expect(canPlan(withGradeStatus(enrolment, "under_review"))).toBe(false);
        expect(canPlan(withGradeStatus(enrolment, "finalized"))).toBe(false);
    });
});

describe("a term at a time", () => {
    const mixed = withTermGrades(enrolment, { prelim: "finalized", midterm: "under_review" });
    const wholeCourse = {
        ...enrolment,
        class: { ...enrolment.class, gradingPeriods: "whole-course" },
    };

    it("answers for the term asked about, and for the class without one", () => {
        expect(getTermGrade(mixed, "prelim").gradeStatus).toBe("finalized");
        expect(getGradeStage(mixed, "prelim")).toBe("final");
        expect(getGradeStage(mixed, "midterm")).toBe("review");
        expect(getGradeStage(mixed, "finals")).toBe("entering");
        expect(getGradeStage(mixed)).toBe("entering");
        expect(showsExpected(mixed, "prelim")).toBe(false);
        expect(showsExpected(mixed, "finals")).toBe(true);
    });

    it("takes the class's status and dates for every term without termGrades", () => {
        const released = withGradeStatus(enrolment, "under_review", { reviewUntil: "2026-12-18" });
        expect(getTermGrade(released, "midterm")).toEqual({
            gradeStatus: "under_review",
            releasedAt: null,
            reviewUntil: "2026-12-18",
            finalizedAt: null,
            reopened: null,
        });
    });

    it("says why a term is closed, the whole class first and the semester last", () => {
        expect(getClosedMessage(mixed, "prelim")).toBe(
            "Prelim is finalized, so it can't be changed.",
        );
        expect(getClosedMessage(mixed, "midterm")).toBeNull();
        expect(getClosedMessage(mixed)).toBeNull();
        const past = { ...mixed, canEdit: false };
        expect(getClosedMessage(past, "prelim")).toBe(
            "Prelim is finalized, so it can't be changed.",
        );
        expect(getClosedMessage(past, "midterm")).toBe(SEMESTER_ENDED_MESSAGE);
        const done = withGradeStatus(enrolment, "finalized");
        expect(getClosedMessage(done, "prelim")).toBe(SUBJECT_FINALIZED_MESSAGE);
    });

    it("names a term as the class does", () => {
        const threeTerms = {
            ...enrolment,
            class: { ...enrolment.class, gradingPeriods: "three-terms" },
        };
        const moved = withTermGrades(threeTerms, { midterm: "finalized" });
        expect(getClosedMessage(moved, "midterm")).toBe(
            "Term 2 is finalized, so it can't be changed.",
        );
    });

    it("opens the sandbox for the terms still being entered", () => {
        expect(getPlanTerms(mixed)).toEqual([{ key: "finals", label: "Finals" }]);
        expect(canPlan(mixed, "finals")).toBe(true);
        expect(canPlan(mixed, "prelim")).toBe(false);
        expect(canPlan(mixed)).toBe(true);
        expect(getPlanTerms({ ...mixed, canEdit: false })).toEqual([]);
        expect(canPlan({ ...mixed, canEdit: false })).toBe(false);
        const released = withTermGrades(enrolment, {
            prelim: "under_review",
            midterm: "under_review",
            finals: "finalized",
        });
        expect(canPlan(released)).toBe(false);
        expect(getPlanTerms(wholeCourse)).toEqual([{ key: "prelim", label: "Whole course" }]);
    });

    it("knows whether any shown term is released", () => {
        expect(isAnyTermReleased(enrolment)).toBe(false);
        expect(isAnyTermReleased(mixed)).toBe(true);
        expect(isAnyTermReleased(withGradeStatus(wholeCourse, "under_review"))).toBe(true);
    });
});

describe("getTermStages", () => {
    const [enrolment] = makeApiEnrolments();

    it("says each term's stage", () => {
        const subject = withTermGrades(enrolment, { prelim: "finalized" });
        const terms = [{ key: "prelim" }, { key: "midterm" }];
        expect(getTermStages(subject, terms)).toEqual({ prelim: "final", midterm: "entering" });
    });

    it("says nothing with one period", () => {
        expect(getTermStages(enrolment, [{ key: "prelim" }])).toBeUndefined();
    });
});
