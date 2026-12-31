// A class that changed to one period keeps its Midterm and Finals tasks, but
// they count in no grade (spec/grading-rules.md §4, T-JM-164): the same for the
// student, the parent and the professor.
import { describe, expect, it } from "vitest";
import { getOfficialSubjects, getSubjectTerm } from "@/features/parent/lib/portal.js";
import { getSummaryRow } from "@/features/professor/lib/record.js";
import { getRosterRow } from "@/features/professor/lib/roster.js";
import { makeStandardRule, makeTask } from "@/test/fixtures.js";
import { calculateUnofficialFinalGrade } from "./grades.js";
import { getCoursesHistory } from "./history.js";
import { getPassSummary } from "./passSummary.js";
import { getGradeGap, getReviewItems } from "./review.js";
import { getShownGrade } from "./simpleView.js";
import { getEnrolledSubjects } from "./subjects.js";

const rule = makeStandardRule();

// Official: Prelim 90, Midterm 50. The student's own: 95 and 100.
function enrolmentOf(gradingPeriods) {
    return {
        id: 1,
        class: {
            subjectCode: "IT101",
            subjectName: "Computer Systems",
            isProfessorsClass: true,
            gradingPeriods,
            gradeStatus: "entering",
        },
        rule,
        grades: {
            prelim: { AT: [makeTask(1, 100, 90, 95, { title: "Quiz 1" })] },
            midterm: { AT: [makeTask(2, 100, 50, 100, { title: "Quiz 2" })] },
            finals: {},
        },
    };
}

const officialGrades = (enrolment) => {
    const { gradingPeriods } = enrolment.class;
    const entry = { id: 1, name: "Ana", grades: enrolment.grades };
    return {
        student: getEnrolledSubjects([enrolment])[0].officialGrade,
        simpleView: getShownGrade(enrolment).grade,
        parentCard: getOfficialSubjects([enrolment])[0].finalGrade,
        parentSubject: getSubjectTerm(enrolment, "midterm").finalGrade,
        roster: getRosterRow(entry, { rule, gradingPeriods }).final,
        classRecord: getSummaryRow(entry, rule, gradingPeriods, []).final.grade,
    };
};

describe("tasks in a term the class doesn't show", () => {
    it("leave every final grade the same as if they weren't there", () => {
        const hidden = enrolmentOf("whole-course");
        expect(new Set(Object.values(officialGrades(hidden)))).toEqual(new Set([90]));
        expect(calculateUnofficialFinalGrade(hidden, rule)).toBe(90);

        const shown = enrolmentOf("prelim-midterm-finals");
        expect(new Set(Object.values(officialGrades(shown)))).toEqual(new Set([70]));
    });

    it("decide who passed only while they show", () => {
        const entries = [enrolmentOf("whole-course")].map(({ id, grades }) => ({ id, grades }));
        expect(getPassSummary(entries, rule, "final", "whole-course").passed).toBe(1);
        expect(getPassSummary(entries, rule, "final", "three-terms").failed).toBe(1);
    });

    it("have no history line and no place in the grade review", () => {
        const hidden = enrolmentOf("whole-course");
        expect(getCoursesHistory([hidden], "midterm")[0].points).toEqual([]);
        expect(getCoursesHistory([hidden], "prelim")[0].points).toHaveLength(1);
        expect(getReviewItems(hidden, "prelim").map(({ title }) => title)).toEqual(["Quiz 1"]);
        expect(getGradeGap(hidden, "prelim")).toMatchObject({ own: 95, official: 90 });

        const shown = enrolmentOf("three-terms");
        expect(getCoursesHistory([shown], "midterm")[0].points).toHaveLength(1);
        expect(getReviewItems(shown, "prelim")).toHaveLength(1);
        expect(getReviewItems(shown, "midterm")).toHaveLength(1);
    });
});
