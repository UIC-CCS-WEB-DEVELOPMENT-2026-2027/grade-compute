// Questions about a score (F28): which ones a task has, when the student can
// ask (again), and how many the professor hasn't acknowledged.
import { describe, expect, it } from "vitest";
import {
    canAsk,
    countAnswer,
    countQuestions,
    countUnacknowledged,
    questionsAbout,
} from "./questions";

const question = (id, taskId, status) => ({ id, taskId, status });

// A class with three periods, or one, and a task in each of two terms.
const classOf = (gradingPeriods = "prelim-midterm-finals") => ({
    gradingPeriods,
    tasks: [
        { id: 7, term: "prelim" },
        { id: 8, term: "midterm" },
    ],
});

describe("questionsAbout", () => {
    it("keeps the task's questions in their order", () => {
        const all = [question(3, 7, "sent"), question(2, 8, "sent"), question(1, 7, "answered")];
        expect(questionsAbout(all, 7).map(({ id }) => id)).toEqual([3, 1]);
    });

    it("has none before they are loaded", () => {
        expect(questionsAbout(undefined, 7)).toEqual([]);
    });
});

describe("canAsk", () => {
    it.each([
        [[], "entering", true],
        [[], "under_review", true],
        [[], "finalized", false],
        [["answered"], "under_review", true],
        [["answered"], "finalized", false],
        [["sent"], "entering", false],
        [["seen", "answered"], "entering", false],
    ])("%j while %s: %s", (statuses, gradeStatus, expected) => {
        const questions = statuses.map((status, index) => question(index, 7, status));
        expect(canAsk(questions, gradeStatus)).toBe(expected);
    });
});

it("takes an acknowledged or answered question out of the class's counts and its term's", () => {
    const counted = { unacknowledgedQuestions: 2, unansweredQuestions: 3 };
    const grades = {
        status: "entering",
        ...counted,
        terms: [
            { term: "prelim", ...counted },
            { term: "midterm", ...counted },
        ],
    };
    const counts = (entry) => [entry.unacknowledgedQuestions, entry.unansweredQuestions];
    const after = (before, now) => countAnswer(grades, "midterm", before, now);

    expect(counts(after("sent", "seen"))).toEqual([1, 3]);
    expect(counts(after("sent", "answered"))).toEqual([1, 2]);
    expect(counts(after("seen", "answered"))).toEqual([2, 2]);
    expect(counts(after("sent", "answered").terms[1])).toEqual([1, 2]);
    expect(counts(after("sent", "answered").terms[0])).toEqual([2, 3]);
    expect(after("sent", "seen").status).toBe("entering");
});

it("leaves the counts for a question about a hidden term's task, or a task that is gone", () => {
    const grades = {
        unacknowledgedQuestions: 2,
        unansweredQuestions: 3,
        terms: [{ term: "prelim" }],
    };
    expect(countAnswer(grades, "finals", "sent", "answered")).toBe(grades);
    expect(countAnswer(grades, undefined, "sent", "answered")).toBe(grades);
});

it("counts questions in words, and those not acknowledged", () => {
    expect([1, 2].map(countQuestions)).toEqual(["1 question", "2 questions"]);
    const three = ["sent", "seen", "sent"].map((s, i) => question(i, 7, s));
    expect(countUnacknowledged(three, classOf())).toBe(2);
    expect(countUnacknowledged(undefined, classOf())).toBe(0);
    expect(countUnacknowledged(three, undefined)).toBe(0);

    // Not one of a student who left the class (T-JM-161).
    const all = [
        { ...question(1, 7, "sent"), enrolmentId: 10 },
        { ...question(2, 7, "sent"), enrolmentId: 11 },
    ];
    expect(countUnacknowledged(all, classOf(), new Set([10]))).toBe(1);
});

it("counts only questions about a task in a term the class shows, as the API does", () => {
    // On Prelim, on Midterm, and on a task that is gone.
    const all = [question(1, 7, "sent"), question(2, 8, "sent"), question(3, 99, "sent")];
    expect(countUnacknowledged(all, classOf())).toBe(2);
    expect(countUnacknowledged(all, classOf("three-terms"))).toBe(2);
    expect(countUnacknowledged(all, classOf("whole-course"))).toBe(1);
});
