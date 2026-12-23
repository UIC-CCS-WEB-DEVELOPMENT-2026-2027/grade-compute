// What a student sees by the class's grade status (F27, T-JM-121).
import { describe, expect, it } from "vitest";
import { makeApiEnrolments, withGradeStatus } from "@/test/apiFixtures.js";
import {
    canPlan,
    getClosedMessage,
    getGradeStage,
    SEMESTER_ENDED_MESSAGE,
    showsExpected,
    SUBJECT_FINALIZED_MESSAGE,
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
