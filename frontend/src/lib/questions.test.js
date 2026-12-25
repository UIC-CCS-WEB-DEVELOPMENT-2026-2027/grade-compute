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

it("takes an acknowledged or answered question out of the class's counts", () => {
    const grades = { status: "entering", unacknowledgedQuestions: 2, unansweredQuestions: 3 };
    const counts = (before, after) => {
        const next = countAnswer(grades, before, after);
        return [next.unacknowledgedQuestions, next.unansweredQuestions];
    };
    expect(counts("sent", "seen")).toEqual([1, 3]);
    expect(counts("sent", "answered")).toEqual([1, 2]);
    expect(counts("seen", "answered")).toEqual([2, 2]);
    expect(countAnswer(grades, "sent", "seen").status).toBe("entering");
});

it("counts questions in words, and those not acknowledged", () => {
    expect([1, 2].map(countQuestions)).toEqual(["1 question", "2 questions"]);
    expect(countUnacknowledged(["sent", "seen", "sent"].map((s, i) => question(i, 7, s)))).toBe(2);
    expect(countUnacknowledged(undefined)).toBe(0);

    // Not one of a student who left the class (T-JM-161).
    const all = [
        { ...question(1, 7, "sent"), enrolmentId: 10 },
        { ...question(2, 7, "sent"), enrolmentId: 11 },
    ];
    expect(countUnacknowledged(all, new Set([10]))).toBe(1);
});
