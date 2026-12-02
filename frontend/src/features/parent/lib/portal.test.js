// The parent portal's official grades (spec/roles/parent.md §3, §4, T-JM-77).
import { describe, expect, it } from "vitest";
import { getOfficialSubjects, getPortalSemesters, getSubjectTerm } from "./portal.js";

const task = (id, title, officialScore, maxScore = 20) => ({
    id,
    type: "",
    title,
    maxScore,
    officialScore,
});

// Quizzes 40%, Exam 60%. Prelim: quizzes 18/20 and 16/20 (90%, 80%: 85),
// exam 80/100 (80) → 0.4 × 85 + 0.6 × 80 = 82. Midterm: only a quiz with
// no score yet. Finals: exam 60/100 → 60. Final grade: (82 + 60) / 2 = 71.
const ENROLMENT = {
    id: 7,
    class: {
        subjectCode: "QA203",
        subjectName: "Web Development",
        professorName: "Prof. Lea Santos",
        programSection: "BSIT-2A",
        gradingPeriods: null,
    },
    rule: {
        ruleName: "Web Lab Rule",
        criteria: [
            { id: "quizzes", name: "Quizzes", weight: 0.4, children: [] },
            { id: "exam", name: "Exam", weight: 0.6, children: [] },
        ],
        effectiveMultipliers: { quizzes: 0.4, exam: 0.6 },
        settings: null,
    },
    grades: {
        prelim: {
            quizzes: [task(1, "Quiz 1", 18), task(2, "Quiz 2", 16)],
            exam: [task(3, "Prelim Exam", 80, 100)],
        },
        midterm: { quizzes: [task(4, "Quiz 3", null)] },
        finals: { exam: [task(5, "Final Exam", 60, 100)] },
    },
};

describe("portal (T-JM-77)", () => {
    it("lists each subject with its official final grade and status", () => {
        const [subject] = getOfficialSubjects([ENROLMENT]);
        expect(subject).toMatchObject({
            id: 7,
            code: "QA203",
            name: "Web Development",
            professor: "Prof. Lea Santos",
            section: "BSIT-2A",
            status: { key: "below", label: "Below passing" },
        });
        expect(subject.finalGrade).toBeCloseTo(71, 10);
    });

    it("says a subject with no official scores has no grades yet", () => {
        const empty = { ...ENROLMENT, grades: { prelim: {}, midterm: {}, finals: {} } };
        expect(getOfficialSubjects([empty])[0]).toMatchObject({
            finalGrade: null,
            status: { key: "none", label: "No grades yet" },
        });
    });

    it("uses the rule's passing grade", () => {
        const lenient = {
            ...ENROLMENT,
            rule: { ...ENROLMENT.rule, settings: { passingGrade: 70 } },
        };
        expect(getOfficialSubjects([lenient])[0].status.key).toBe("passing");
    });

    it("shows one term with each criterion's tasks and official scores", () => {
        const view = getSubjectTerm(ENROLMENT, "prelim");
        expect(view.termKey).toBe("prelim");
        expect(view.termGrade).toBeCloseTo(82, 10);
        expect(view.termStatus.label).toBe("Passing");
        expect(view.finalGrade).toBeCloseTo(71, 10);
        expect(view.criteria).toEqual([
            {
                id: "quizzes",
                name: "Quizzes",
                share: 4000,
                tasks: [
                    { id: 1, title: "Quiz 1", score: 18, maxScore: 20 },
                    { id: 2, title: "Quiz 2", score: 16, maxScore: 20 },
                ],
            },
            {
                id: "exam",
                name: "Exam",
                share: 6000,
                tasks: [{ id: 3, title: "Prelim Exam", score: 80, maxScore: 100 }],
            },
        ]);
    });

    it("keeps a task with no score, and a criterion with no tasks, in a term", () => {
        const view = getSubjectTerm(ENROLMENT, "midterm");
        expect(view.termGrade).toBeNull();
        expect(view.termStatus.label).toBe("No grades yet");
        expect(view.criteria[0].tasks).toEqual([
            { id: 4, title: "Quiz 3", score: null, maxScore: 20 },
        ]);
        expect(view.criteria[1].tasks).toEqual([]);
    });

    it("follows the class's grading periods", () => {
        const whole = {
            ...ENROLMENT,
            class: { ...ENROLMENT.class, gradingPeriods: "whole-course" },
        };
        const view = getSubjectTerm(whole, "finals");
        expect(view.terms).toEqual([{ key: "prelim", label: "Whole course" }]);
        expect(view.termKey).toBe("prelim");
    });

    it("offers last academic year's semesters and this one's", () => {
        const choices = getPortalSemesters({ semester: "first", academicYear: "2026-2027" });
        expect(choices.map((choice) => choice.id)).toEqual([
            "first-2025-2026",
            "second-2025-2026",
            "summer-2025-2026",
            "first-2026-2027",
            "second-2026-2027",
            "summer-2026-2027",
        ]);
        expect(choices[3].label).toBe("First Semester 2026–2027");
    });
});
