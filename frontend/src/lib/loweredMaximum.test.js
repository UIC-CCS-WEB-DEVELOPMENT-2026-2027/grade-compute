// A student's own score above a maximum the professor lowered counts in no
// grade, chart or plan (F8, T-JM-165): everything is as if it weren't there.
import { describe, expect, it } from "vitest";
import { makeStandardRule, makeTask } from "@/test/fixtures.js";
import {
    calculateOfficialFinalGrade,
    calculateUnofficialFinalGrade,
    calculateUnofficialGrade,
} from "./grades.js";
import { getCoursesHistory, getGradeHistory, getPlanPoints } from "./history.js";
import { getGradeGap, getReviewItems, hasOwnScores } from "./review.js";
import { getSandboxPlan, withDraftScores } from "./sandbox.js";
import { getLatestTermKey } from "./simpleView.js";

const rule = makeStandardRule();

// Quiz 1 has an official score with the student's own under it, Quiz 2 only
// the student's own. Both own scores are `own` out of 40.
function enrolmentOf(own, sandboxTerm = {}) {
    return {
        id: 1,
        class: {
            subjectCode: "IT101",
            subjectName: "Computer Systems",
            isProfessorsClass: true,
            gradingPeriods: "three",
            gradeStatus: "entering",
        },
        rule,
        targetGradeSandbox: { terms: { midterm: sandboxTerm } },
        grades: {
            prelim: { AT: [makeTask(1, 40, 30, null)] },
            midterm: { AT: [makeTask(2, 40, 20, own), makeTask(3, 40, null, own)] },
            finals: {},
        },
    };
}

const everything = (enrolment) => ({
    term: calculateUnofficialGrade(enrolment, "midterm", rule),
    final: calculateUnofficialFinalGrade(enrolment, rule),
    official: calculateOfficialFinalGrade(enrolment, rule),
    history: getGradeHistory(enrolment, rule, "midterm"),
    courses: getCoursesHistory([enrolment], "midterm"),
    planPoints: getPlanPoints(enrolment, rule, "midterm", 80).points,
    required: getSandboxPlan(enrolment, rule, "midterm", 80).required,
    hasOwn: hasOwnScores(enrolment, "midterm"),
    gap: getGradeGap(enrolment, "midterm"),
    review: getReviewItems(enrolment, "midterm"),
});

describe("an own score above the maximum", () => {
    it("counts like no score at all", () => {
        expect(everything(enrolmentOf(45))).toEqual(everything(enrolmentOf(null)));
    });

    it("counts again once it fits", () => {
        const counted = everything(enrolmentOf(40));
        expect(counted.hasOwn).toBe(true);
        expect(counted.review).toHaveLength(2);
        expect(counted.term).toBeGreaterThan(everything(enrolmentOf(45)).term);
    });

    it("doesn't count as a draft either", () => {
        const drafted = (score) =>
            everything(
                withDraftScores(enrolmentOf(null, { draftScores: { 3: score } }), "midterm"),
            );
        expect(drafted("45").term).toBe(everything(enrolmentOf(null)).term);
        expect(drafted("40").term).not.toBe(everything(enrolmentOf(null)).term);
    });

    it("doesn't make its term the latest one with a score", () => {
        const terms = [{ key: "prelim" }, { key: "midterm" }];
        const enrolment = (own) => {
            const subject = enrolmentOf(own);
            subject.grades.midterm.AT.shift();
            return subject;
        };
        expect(getLatestTermKey(enrolment(45), terms)).toBe("prelim");
        expect(getLatestTermKey(enrolment(40), terms)).toBe("midterm");
    });
});
