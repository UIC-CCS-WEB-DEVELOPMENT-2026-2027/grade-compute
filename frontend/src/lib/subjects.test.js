// Characterization tests for subjects.js: the student's enrolled subjects and
// the rule the Add Subject form starts on, from the API's enrolments.
import { describe, expect, it } from "vitest";
import { makeApiEnrolments, makeApiRules } from "@/test/apiFixtures.js";
import { makeTask } from "@/test/fixtures.js";
import {
    getEnrolledSubjects,
    getInitialRuleId,
    getLinkChangeLines,
    getVerificationRequests,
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
        const [enrolment] = makeApiEnrolments();
        enrolment.rule = { ...enrolment.rule, id: 9 };
        expect(getInitialRuleId([enrolment], rules)).toBe(1);
    });

    it("falls back to the first rule, then to null", () => {
        expect(getInitialRuleId([], makeApiRules())).toBe(1);
        expect(getInitialRuleId([], [])).toBeNull();
        expect(getInitialRuleId(undefined, undefined)).toBeNull();
    });
});

describe("getLinkChangeLines", () => {
    const changes = {
        ruleFrom: "My rule",
        ruleTo: "Lecture rule",
        tasksKept: 3,
        tasksNotCounted: 0,
        draftScoresDropped: false,
    };

    it("lists what linking changes, in the order the student meets it", () => {
        expect(getLinkChangeLines(changes)).toEqual([
            "The grading rule changes from My rule to Lecture rule.",
            "Your professor's tasks and official scores appear.",
            "Your 3 tasks stay, as your own tasks, with your scores.",
            "Your targets carry over.",
        ]);
    });

    it("says which of the student's tasks won't count, and that drafts go", () => {
        const lines = getLinkChangeLines({
            ...changes,
            tasksKept: 1,
            tasksNotCounted: 1,
            draftScoresDropped: true,
        });
        expect(lines).toContain("Your 1 task stays, as your own task, with your scores.");
        expect(lines).toContain("1 of them won't count: your professor's rule has no part for it.");
        expect(lines).toContain(
            "Your sandbox draft scores are dropped, because they belonged to your old tasks.",
        );
    });

    it("leaves out the tasks line when the student has none", () => {
        const lines = getLinkChangeLines({ ...changes, tasksKept: 0 });
        expect(
            lines.some((line) => line.includes("task stays") || line.includes("tasks stay")),
        ).toBe(false);
    });

    it("has nothing to list without changes", () => {
        expect(getLinkChangeLines(null)).toEqual([]);
    });
});

describe("getVerificationRequests", () => {
    function withRequest(id, subjectCode, verificationRequest) {
        const [enrolment] = makeApiEnrolments();
        return {
            ...enrolment,
            id,
            class: { ...enrolment.class, subjectCode, professorName: "Prof. Cruz" },
            verificationRequest,
        };
    }

    it("lists waiting, proposed and rejected requests, the ones to answer first", () => {
        const rows = getVerificationRequests([
            withRequest(1, "IT1", { id: 11, status: "pending", note: null, proposedClassId: null }),
            withRequest(2, "IT2", {
                id: 12,
                status: "rejected",
                note: "No such class.",
                proposedClassId: null,
            }),
            withRequest(3, "IT3", {
                id: 13,
                status: "link_proposed",
                note: null,
                proposedClassId: 9,
            }),
        ]);
        expect(rows.map((row) => [row.subjectCode, row.status])).toEqual([
            ["IT3", "link_proposed"],
            ["IT1", "pending"],
            ["IT2", "rejected"],
        ]);
        expect(rows[2]).toMatchObject({
            requestId: 12,
            enrolmentId: 2,
            subjectName: "Computer Systems Servicing",
            professor: "Prof. Cruz",
            note: "No such class.",
        });
    });

    it("leaves out linked requests and subjects with none", () => {
        const rows = getVerificationRequests([
            withRequest(1, "IT1", { id: 11, status: "linked", note: null, proposedClassId: 9 }),
            withRequest(2, "IT2", null),
        ]);
        expect(rows).toEqual([]);
        expect(getVerificationRequests(undefined)).toEqual([]);
    });
});
