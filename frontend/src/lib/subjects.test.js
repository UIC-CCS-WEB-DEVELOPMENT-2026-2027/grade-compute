// Characterization tests for subjects.js: the student's enrolled subjects and
// the rule the Add Subject form starts on, from the API's enrolments.
import { describe, expect, it } from "vitest";
import {
    makeApiEnrolments,
    makeApiRules,
    makeTermsEnrolment,
    withGradeStatus,
} from "@/test/apiFixtures.js";
import { makeTask } from "@/test/fixtures.js";
import {
    getEnrolledSubjects,
    getInitialRuleId,
    getSubjectColor,
    PASSING_GRADE,
} from "./subjects.js";

describe("getEnrolledSubjects", () => {
    it("returns one row per enrolment, with both final grades and a status", () => {
        const rows = getEnrolledSubjects(makeApiEnrolments());
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            enrolmentId: 101,
            subjectCode: "IT101",
            subjectName: "Computer Systems Servicing",
            professor: "Prof. Maria Santos",
            status: "passing",
        });
        expect(rows[0].officialGrade).toBeCloseTo(90, 10);
        expect(rows[0].expectedGrade).toBeCloseTo(90, 10);
    });

    it("returns nothing before the enrolments arrive", () => {
        expect(getEnrolledSubjects(undefined)).toEqual([]);
        expect(getEnrolledSubjects([])).toEqual([]);
    });

    it('status follows the expected grade: 75 passes, below 75 does not, null is "none"', () => {
        expect(PASSING_GRADE).toBe(75);
        const statusFor = (tasks) => {
            const [enrolment] = makeApiEnrolments();
            enrolment.grades = { prelim: { AT: tasks } };
            return getEnrolledSubjects([enrolment])[0];
        };
        expect(statusFor([makeTask("a", 100, null, 75)])).toMatchObject({
            status: "passing",
            officialGrade: null,
        });
        expect(statusFor([makeTask("a", 100, null, 74.99)]).status).toBe("below");
        expect(statusFor([])).toMatchObject({
            status: "none",
            officialGrade: null,
            expectedGrade: null,
        });
    });

    it('shows "Awaiting assignment" when the class has no professor name', () => {
        const [enrolment] = makeApiEnrolments();
        enrolment.class.professorName = null;
        expect(getEnrolledSubjects([enrolment])[0].professor).toBe("Awaiting assignment");
    });
});

describe("once the final grades are released (F27)", () => {
    // Official 70 (below), the student's own score would lift it to 80.
    const [enrolment] = makeApiEnrolments();
    enrolment.grades = {
        prelim: { AT: [makeTask("a", 100, 70, null), makeTask("b", 100, null, 90)] },
    };

    it("has no expected grade, and the status follows the official one", () => {
        expect(getEnrolledSubjects([enrolment])[0]).toMatchObject({
            stage: "entering",
            canPlan: true,
            expectedGrade: expect.closeTo(80, 10),
            status: "passing",
        });
        ["under_review", "finalized"].forEach((status) =>
            expect(getEnrolledSubjects([withGradeStatus(enrolment, status)])[0]).toMatchObject({
                stage: status === "finalized" ? "final" : "review",
                canPlan: false,
                officialGrade: expect.closeTo(70, 10),
                expectedGrade: null,
                expectedScale: null,
                status: "below",
            }),
        );
    });

    it("says whether the student can remove the subject", () => {
        expect(getEnrolledSubjects([enrolment])[0].canEdit).toBe(true);
        expect(getEnrolledSubjects([withGradeStatus(enrolment, "finalized")])[0].canEdit).toBe(
            false,
        );
    });
});

describe("isOwnSubject", () => {
    it("is true for a subject the student added, false for a professor's class", () => {
        const rows = [true, false].map((isProfessorsClass) => {
            const [enrolment] = makeApiEnrolments();
            enrolment.class.isProfessorsClass = isProfessorsClass;
            return getEnrolledSubjects([enrolment])[0].isOwnSubject;
        });
        expect(rows).toEqual([false, true]);
    });
});

describe("getSubjectColor", () => {
    it("gives neighbours different colours and starts again after eight", () => {
        const colors = Array.from({ length: 9 }, (_, index) => getSubjectColor(index));
        expect(colors[0]).toBe("var(--color-criteria-1)");
        expect(new Set(colors.slice(0, 8)).size).toBe(8);
        expect(colors[8]).toBe(colors[0]);
    });
});

describe("getInitialRuleId", () => {
    it("starts on the rule of the most recently added subject", () => {
        const rules = makeApiRules();
        rules.push({ ...rules[0], id: 2, ruleName: "Other" });
        const [first] = makeApiEnrolments();
        const later = { ...first, id: 102, rule: rules[1] };
        expect(getInitialRuleId([later, first], rules)).toBe(2);
        expect(getInitialRuleId([first, later], rules)).toBe(2);
    });

    it("skips a rule the student can no longer use", () => {
        const rules = makeApiRules();
        const [older] = makeApiEnrolments();
        const latest = { ...older, id: 102, rule: { ...older.rule, id: 9 } };
        expect(getInitialRuleId([latest, older], rules)).toBe(1);
        expect(getInitialRuleId([latest], rules)).toBeNull();
    });

    it("chooses none when no rule was used before, so the student does", () => {
        expect(getInitialRuleId([], makeApiRules())).toBeNull();
        expect(getInitialRuleId([], [])).toBeNull();
        expect(getInitialRuleId(undefined, undefined)).toBeNull();
    });
});

describe("a class with a released term", () => {
    // Passing at 87: the expected grade passes and the official one doesn't.
    function rowFor(statuses) {
        const enrolment = makeTermsEnrolment(statuses);
        const rule = { ...enrolment.rule, settings: { passingGrade: 87 } };
        return getEnrolledSubjects([{ ...enrolment, rule }])[0];
    }

    it("keeps the expected grade until every term is released", () => {
        const row = rowFor();
        expect(row.expectedGrade).toBeCloseTo(87.7333, 3);
        expect(row.officialGrade).toBeCloseTo(86.5333, 3);
        expect(row).toMatchObject({ stage: "entering", canPlan: true, status: "passing" });

        const released = rowFor({
            prelim: "finalized",
            midterm: "under_review",
            finals: "under_review",
        });
        expect(released.officialGrade).toBeCloseTo(86.5333, 3);
        expect(released).toMatchObject({
            expectedGrade: null,
            stage: "review",
            canPlan: false,
            status: "below",
        });
    });
});
