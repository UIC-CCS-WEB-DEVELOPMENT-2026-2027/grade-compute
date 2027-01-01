import { describe, expect, it } from "vitest";
import { makeTermsEnrolment } from "@/test/apiFixtures.js";
import { makeTask } from "@/test/fixtures.js";
import { getClassTerms } from "@/lib/terms";
import { hasTaskCountedAsZero } from "./emptyTasks.js";

// Labs 60%, Exam 40%. emptyTasks: how the rule counts a task with no score. finals:
// the tasks of Finals' exam.
function counts({ emptyTasks = "zero", finals = [], periods } = {}) {
    const enrolment = makeTermsEnrolment();
    enrolment.rule.settings = { ...enrolment.rule.settings, emptyTasks };
    enrolment.grades.finals = { Labs: [], Exam: finals };
    return hasTaskCountedAsZero(enrolment, getClassTerms(periods));
}
const EMPTY = makeTask("f9", 100, null, null);

describe("hasTaskCountedAsZero", () => {
    it("is true for a professor's task with no official score under a rule that counts it", () => {
        expect(counts({ finals: [EMPTY] })).toBe(true);
        // The student's own score isn't in the official grade.
        expect(counts({ finals: [makeTask("f9", 100, null, 80)] })).toBe(true);
    });

    it("is false under any other rule", () => {
        expect(counts({ emptyTasks: "skip", finals: [EMPTY] })).toBe(false);
    });

    it("is false when every task of the professor's has a score, 0 included", () => {
        expect(counts()).toBe(false);
        expect(counts({ finals: [makeTask("f9", 100, 0, null)] })).toBe(false);
    });

    it("leaves out the student's own tasks, and terms the class doesn't show", () => {
        const own = makeTask("f9", 100, null, null, { isCustomTask: true });
        expect(counts({ finals: [own] })).toBe(false);
        expect(counts({ finals: [EMPTY], periods: "whole-course" })).toBe(false);
    });
});
