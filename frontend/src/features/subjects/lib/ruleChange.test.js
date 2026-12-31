// Moving a student's own subject to another rule (F7, T-JM-191).
import { describe, expect, it } from "vitest";
import { getRuleChangePreview, getStartingMoves, getTaskGroups } from "./ruleChange.js";

const leaf = (id, name = id) => ({ id, name, weight: 0.5, children: [] });
const makeRule = (id, leaves) => ({
    id,
    ruleName: `Rule ${id}`,
    criteria: leaves,
    effectiveMultipliers: Object.fromEntries(leaves.map((item) => [item.id, 0.5])),
});
const old = makeRule(1, [leaf("AT", "Quizzes"), leaf("Exam")]);
const next = makeRule(2, [leaf("q", " quizzes "), leaf("Exam", "Projects")]);
const task = (id, score) => ({
    id,
    title: `Task ${id}`,
    maxScore: 100,
    studentReportedScore: String(score),
});

const enrolment = (grades = {}) => ({
    id: 7,
    class: { gradingPeriods: null },
    rule: old,
    grades: {
        prelim: { AT: [task(1, 80)], Exam: [task(2, 60)] },
        midterm: { AT: [task(3, 90)] },
        finals: {},
        ...grades,
    },
});

describe("getTaskGroups", () => {
    it("lists the criteria that have tasks, in the rule's order, over every term", () => {
        expect(getTaskGroups(enrolment())).toEqual([
            {
                key: "AT",
                name: "Quizzes",
                label: "Quizzes",
                counted: true,
                titles: ["Task 1", "Task 3"],
            },
            { key: "Exam", name: "Exam", label: "Exam", counted: true, titles: ["Task 2"] },
        ]);
    });

    it("puts the tasks that don't count now last", () => {
        const groups = getTaskGroups(enrolment({ finals: { "~TLA": [task(4, 50)], AT: [] } }));
        expect(groups.map(({ key, counted }) => [key, counted])).toEqual([
            ["AT", true],
            ["Exam", true],
            ["~TLA", false],
        ]);
        expect(groups[2]).toMatchObject({ label: null, titles: ["Task 4"] });
    });

    it("has every group uncounted when the rule can't be read", () => {
        const groups = getTaskGroups({ ...enrolment(), rule: null });
        expect(groups.map((group) => group.counted)).toEqual([false, false]);
    });
});

describe("getStartingMoves", () => {
    it("starts on the criterion with the same name, whatever its id", () => {
        // The new rule's "Exam" id is called Projects, so it isn't a match.
        expect(getStartingMoves(getTaskGroups(enrolment()), next)).toEqual({
            AT: "q",
            Exam: undefined,
        });
    });

    it("leaves the choice to the student when two have that name", () => {
        const twice = makeRule(3, [leaf("a", "Quizzes"), leaf("b", "Quizzes")]);
        expect(getStartingMoves(getTaskGroups(enrolment()), twice).AT).toBeUndefined();
    });

    it("keeps the tasks that don't count now that way", () => {
        const groups = getTaskGroups(enrolment({ finals: { "~TLA": [task(4, 50)] } }));
        expect(getStartingMoves(groups, next)["~TLA"]).toBeNull();
    });
});

describe("getRuleChangePreview", () => {
    it("gives each term's expected grade and the final one, now and after", () => {
        const preview = getRuleChangePreview(enrolment(), next, { AT: "q", Exam: null });
        // Now: (80 + 60) / 2 = 70 and 90. After: only the quizzes count.
        expect(preview.terms).toEqual([
            { key: "prelim", label: "Prelim", now: 70, next: 80 },
            { key: "midterm", label: "Midterm", now: 90, next: 90 },
            { key: "finals", label: "Finals", now: null, next: null },
        ]);
        expect(preview.final).toEqual({ now: 80, next: 85 });
        expect(preview.lostTaskCount).toBe(1);
    });

    it("puts two criteria's tasks together, and leaves the record as it was", () => {
        const record = enrolment();
        const preview = getRuleChangePreview(record, next, { AT: "q", Exam: "q" });
        expect(preview.terms[0].next).toBe(70);
        expect(preview.lostTaskCount).toBe(0);
        expect(record).toEqual(enrolment());
    });

    it("doesn't count tasks as lost that already don't count, and counts one brought back", () => {
        const record = enrolment({ finals: { "~TLA": [task(4, 50)] } });
        const same = { AT: "AT", Exam: "Exam", "~TLA": null };
        expect(getRuleChangePreview(record, old, same).lostTaskCount).toBe(0);
        const back = getRuleChangePreview(record, old, { ...same, "~TLA": "Exam" });
        expect(back.terms[2]).toMatchObject({ now: null, next: 50 });
    });
});
