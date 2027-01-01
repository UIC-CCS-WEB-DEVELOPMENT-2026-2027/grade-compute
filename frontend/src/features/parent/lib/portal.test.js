// The parent portal's official grades (spec/roles/parent.md §3, §4, T-JM-77).
import { describe, expect, it } from "vitest";
import { getNewScores, getOfficialSubjects, getPortalSemesters, getSubjectTerm } from "./portal.js";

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

const withStatus = (gradeStatus) => ({ ...ENROLMENT, class: { ...ENROLMENT.class, gradeStatus } });

describe("the grade's name (T-JM-194)", () => {
    it.each([
        [undefined, "Grade so far"],
        ["entering", "Grade so far"],
        // Also a reopened class.
        ["under_review", "Final grade"],
        ["finalized", "Final grade"],
    ])("of a class that is %s is “%s”", (status, label) => {
        expect(getOfficialSubjects([withStatus(status)])[0].gradeLabel).toBe(label);
        expect(getSubjectTerm(withStatus(status), "prelim").finalLabel).toBe(label);
    });

    it("comes with whether an empty task counts as zero", () => {
        const settings = { emptyTasks: "zero" };
        const zero = { ...ENROLMENT, rule: { ...ENROLMENT.rule, settings } };
        expect(getSubjectTerm(ENROLMENT, "midterm").emptyCountsAsZero).toBe(false);
        expect(getSubjectTerm(zero, "midterm").emptyCountsAsZero).toBe(true);
    });
});

describe("each term's own grade status (F27, T-JM-210)", () => {
    const withTerms = (termGrades, extra = {}) => ({
        ...ENROLMENT,
        class: { ...ENROLMENT.class, gradeStatus: "entering", termGrades, ...extra },
    });
    const mixed = withTerms({
        prelim: { gradeStatus: "finalized" },
        midterm: { gradeStatus: "under_review" },
        finals: { gradeStatus: "entering" },
    });

    it.each([
        ["prelim", "final"],
        ["midterm", "review"],
        ["finals", "entering"],
    ])("gives %s its own stage, and leaves the final grade so far", (term, stage) => {
        expect(getSubjectTerm(mixed, term)).toMatchObject({
            termStage: stage,
            finalStage: "entering",
            finalLabel: "Grade so far",
        });
    });

    it("has no stage of its own for the term of a class with one period", () => {
        const whole = withTerms(
            { prelim: { gradeStatus: "finalized" } },
            { gradingPeriods: "whole-course", gradeStatus: "finalized" },
        );
        expect(getSubjectTerm(whole, "prelim")).toMatchObject({
            termStage: "entering",
            finalStage: "final",
        });
    });
});

describe("getNewScores (T-JM-194)", () => {
    const NOW = new Date("2026-11-11T04:00:00Z");
    const scored = (id, officialScoredAt, officialScore = 18) => ({
        ...task(id, `Quiz ${id}`, officialScore),
        officialScoredAt,
    });
    // An enrolment whose prelim quizzes are these tasks.
    const withQuizzes = (quizzes, changes = {}) => ({
        ...ENROLMENT,
        ...changes,
        grades: { prelim: { quizzes } },
    });
    const ids = (enrolments) => getNewScores(enrolments, NOW).map((score) => score.taskId);

    it("lists the newest first, with what a row shows and opens", () => {
        const enrolment = {
            ...ENROLMENT,
            grades: {
                prelim: { quizzes: [scored(1, "2026-11-08T02:00:00.000000Z")] },
                midterm: { exam: [scored(2, "2026-11-10T02:00:00.000000Z", 15)] },
            },
        };
        const scores = getNewScores([enrolment], NOW);
        expect(scores.map((score) => score.taskId)).toEqual([2, 1]);
        expect(scores[0]).toEqual({
            taskId: 2,
            enrolmentId: 7,
            code: "QA203",
            title: "Quiz 2",
            score: 15,
            maxScore: 20,
            scoredAt: "2026-11-10T02:00:00.000000Z",
            term: "midterm",
        });
    });

    it("puts the later task first when two were scored together", () => {
        const at = "2026-11-10T02:00:00.000000Z";
        expect(ids([withQuizzes([scored(1, at), scored(2, at)])])).toEqual([2, 1]);
    });

    it("keeps 14 days exactly, and not a second more", () => {
        const quizzes = [scored(1, "2026-10-28T04:00:00Z"), scored(2, "2026-10-28T03:59:59Z")];
        expect(ids([withQuizzes(quizzes)])).toEqual([1]);
    });

    it("lists at most five, the newest across every subject", () => {
        const day = (id) => scored(id, `2026-11-0${id}T02:00:00Z`);
        const first = withQuizzes([day(1), day(3), day(5)]);
        const second = withQuizzes([day(2), day(4), day(6)], { id: 8 });
        expect(ids([first, second])).toEqual([6, 5, 4, 3, 2]);
    });

    it("lists a score of 0, but not a cleared one or one with no date", () => {
        const at = "2026-11-10T02:00:00Z";
        const enrolment = withQuizzes([scored(1, at, 0), scored(2, at, null), scored(3, null)]);
        expect(getNewScores([enrolment], NOW)).toMatchObject([{ taskId: 1, score: 0 }]);
    });

    it("leaves out a term the class doesn't show (T-JM-164)", () => {
        const whole = {
            ...ENROLMENT,
            class: { ...ENROLMENT.class, gradingPeriods: "whole-course" },
            grades: { finals: { exam: [scored(1, "2026-11-10T02:00:00Z")] } },
        };
        expect(ids([whole])).toEqual([]);
    });

    it("skips a subject whose rule can't be read, and keeps the others", () => {
        const at = "2026-11-10T02:00:00Z";
        const bad = withQuizzes([scored(1, at)], { rule: null, ruleProblem: true });
        expect(ids([bad, withQuizzes([scored(2, at)], { id: 8 })])).toEqual([2]);
    });

    it("has nothing before the subjects load", () => {
        expect(getNewScores(undefined, NOW)).toEqual([]);
    });
});
