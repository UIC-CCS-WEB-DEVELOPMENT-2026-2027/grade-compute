// What linking the student's own subject to a professor's class does to each
// of its tasks (spec/roles/professor.md §6).
import { describe, expect, it } from "vitest";
import { getClassTerms } from "@/lib/terms.js";
import {
    getLinkEffects,
    getPairOptions,
    getPairWarning,
    getStartingOutcomes,
    getSuggestedSubject,
    hasUnanswered,
    toOutcomePayload,
} from "./linkPreview.js";

const TASKS = [
    { id: 91, term: "prelim", title: "Quiz 1", criterionName: "Quizzes", maxScore: 20 },
    { id: 92, term: "prelim", title: "Quiz 2", criterionName: "Quizzes", maxScore: 20 },
    { id: 93, term: "midterm", title: "Quiz 3", criterionName: "Quizzes", maxScore: 20 },
];

const own = (id, extra = {}) => ({
    id,
    term: "prelim",
    title: `Mine ${id}`,
    score: 10,
    maxScore: 20,
    matchId: null,
    countsIfKept: true,
    ...extra,
});

const SUBJECT = {
    enrolmentId: 5,
    ruleFrom: "My rule",
    draftScoresDropped: false,
    tasks: [own(1, { matchId: 91 }), own(2), own(3, { title: "Lab 1", countsIfKept: false })],
};

// A class with one period shows only the first term (T-JM-147).
describe("a task in a term the class doesn't show", () => {
    const terms = getClassTerms("whole-course");
    const hidden = own(1, { term: "midterm" });
    const merged = own(2, { term: "midterm", matchId: 93 });
    const tasks = [hidden, merged, own(3)];
    const start = getStartingOutcomes({ tasks }, terms);

    it("has no answer to start with, unless it matches", () => {
        expect(start).toEqual({
            1: { action: null, taskId: null },
            2: { action: "pair", taskId: 93 },
            3: { action: "keep", taskId: null },
        });
        expect(getStartingOutcomes({ tasks }, getClassTerms("three-terms"))[1].action).toBe("keep");
    });

    it("can be any task the class shows that nothing else is paired with", () => {
        expect(getPairOptions(TASKS, start, hidden, terms).map(({ id }) => id)).toEqual([91, 92]);
        const paired = { ...start, 3: { action: "pair", taskId: 91 } };
        expect(getPairOptions(TASKS, paired, hidden, terms).map(({ id }) => id)).toEqual([92]);
    });

    it("waits until an action, and a task to pair with, are chosen", () => {
        expect(hasUnanswered(start)).toBe(true);
        expect(hasUnanswered({ ...start, 1: { action: "pair", taskId: null } })).toBe(true);
        expect(hasUnanswered({ ...start, 1: { action: "pair", taskId: 91 } })).toBe(false);
        expect(hasUnanswered({ ...start, 1: { action: "move", taskId: null } })).toBe(false);
    });

    it("says when a moved task won't count", () => {
        const lab = own(1, { term: "midterm", title: "Lab 1", countsIfKept: false });
        const lines = getLinkEffects(
            "Rule",
            { ruleFrom: "My rule", draftScoresDropped: false, tasks: [lab] },
            { 1: { action: "move", taskId: null } },
        );
        expect(lines.at(-1)).toBe("Lab 1 won't count: your professor's class has no part for it.");
    });
});

describe("getSuggestedSubject", () => {
    it("takes the same code before the same title, and nothing else", () => {
        const code = { enrolmentId: 1, reason: "code" };
        const title = { enrolmentId: 2, reason: "title" };
        const other = { enrolmentId: 3, reason: null };

        expect(getSuggestedSubject([title, code, other])).toBe(code);
        expect(getSuggestedSubject([other, title])).toBe(title);
        expect(getSuggestedSubject([other])).toBeNull();
        expect(getSuggestedSubject([])).toBeNull();
    });
});

describe("getStartingOutcomes", () => {
    it("merges the matching tasks and keeps the rest", () => {
        expect(getStartingOutcomes(SUBJECT)).toEqual({
            1: { action: "pair", taskId: 91 },
            2: { action: "keep", taskId: null },
            3: { action: "keep", taskId: null },
        });
    });
});

describe("getPairOptions", () => {
    it("offers the same term's tasks that nothing else is paired with", () => {
        const outcomes = getStartingOutcomes(SUBJECT);
        expect(getPairOptions(TASKS, outcomes, SUBJECT.tasks[1]).map((task) => task.id)).toEqual([
            92,
        ]);
    });

    it("keeps offering the task this one is paired with", () => {
        const outcomes = { ...getStartingOutcomes(SUBJECT), 2: { action: "pair", taskId: 92 } };
        expect(getPairOptions(TASKS, outcomes, SUBJECT.tasks[1]).map((task) => task.id)).toEqual([
            92,
        ]);
        expect(getPairOptions(TASKS, outcomes, SUBJECT.tasks[2])).toEqual([]);
    });
});

describe("getPairWarning", () => {
    it("says when the score is more than the task's maximum", () => {
        expect(getPairWarning(own(2, { score: 22, maxScore: 25 }), TASKS[0])).toBe(
            "Your score (22) is more than this task's 20, so it won't carry over.",
        );
    });

    it("says nothing when the score fits, or there is none", () => {
        expect(getPairWarning(own(2, { score: 20 }), TASKS[0])).toBeNull();
        expect(getPairWarning(own(2, { score: null }), TASKS[0])).toBeNull();
        expect(getPairWarning(own(2), undefined)).toBeNull();
    });
});

describe("getLinkEffects", () => {
    it("lists the rule, the targets and the kept tasks that won't count", () => {
        expect(getLinkEffects("Lecture rule", SUBJECT, getStartingOutcomes(SUBJECT))).toEqual([
            "The grading rule changes from My rule to Lecture rule.",
            "Your targets carry over.",
            "Lab 1 won't count: your professor's class has no part for it.",
        ]);
    });

    it("names several tasks, and says the sandbox's draft scores are cleared", () => {
        const subject = {
            ...SUBJECT,
            draftScoresDropped: true,
            tasks: SUBJECT.tasks.map((task) => ({ ...task, countsIfKept: false })),
        };
        expect(getLinkEffects("Lecture rule", subject, getStartingOutcomes(subject))).toEqual([
            "The grading rule changes from My rule to Lecture rule.",
            "Your targets carry over.",
            "Your sandbox draft scores are cleared, because they belonged to your old tasks.",
            "Mine 2 and Lab 1 won't count: your professor's class has no part for them.",
        ]);
    });

    it("doesn't say a rule changes to one of the same name", () => {
        expect(getLinkEffects("My rule", SUBJECT, getStartingOutcomes(SUBJECT))[0]).toBe(
            "The grading rule becomes your professor's My rule.",
        );
    });

    it("leaves out a removed task", () => {
        const outcomes = { ...getStartingOutcomes(SUBJECT), 3: { action: "remove", taskId: null } };
        expect(getLinkEffects("Lecture rule", SUBJECT, outcomes)).toHaveLength(2);
    });
});

describe("toOutcomePayload", () => {
    it("sends every own task once", () => {
        expect(toOutcomePayload(getStartingOutcomes(SUBJECT))).toEqual([
            { ownTaskId: 1, action: "pair", taskId: 91 },
            { ownTaskId: 2, action: "keep", taskId: null },
            { ownTaskId: 3, action: "keep", taskId: null },
        ]);
    });
});
