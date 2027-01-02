// The course goal, the targets that follow it, and what a final term changes
// for them (F2a, F9, T-JM-214).
import { describe, expect, it } from "vitest";
import { inOnePeriod, makeTermsEnrolment } from "@/test/apiFixtures.js";
import { makeTask } from "@/test/fixtures.js";
import {
    followsGoal,
    getCourseGoal,
    getFollowedTargets,
    getGoalUpdate,
    getTargetMoves,
} from "./courseGoal.js";

const nothing = { Labs: [], Exam: [] };
const CHANGE = 12;
const FINAL = { changeId: CHANGE, term: "prelim" };

// Prelim's official grade is 86.4 and Midterm's 91.6, so 88% for the course
// needs 86 in Finals. plans: each term's saved plan.
function subject({ goal = 88, plans = {}, statuses, grades = {} } = {}) {
    return {
        ...makeTermsEnrolment(statuses ?? { prelim: "finalized", midterm: "finalized" }, {
            finals: nothing,
            ...grades,
        }),
        targetGradeSandbox: { courseGoal: goal, terms: plans },
    };
}
// Only Prelim is final: 85% for the course needs 84.3 in both other terms.
const twoLeft = (plans, goal = 85) =>
    subject({
        goal,
        plans,
        statuses: { prelim: "finalized" },
        grades: { midterm: nothing },
    });
const following = (target, extra) => ({
    sandboxDesiredFinalGrade: target,
    followsGoal: true,
    ...extra,
});
const typed = (target, extra) => ({ sandboxDesiredFinalGrade: target, ...extra });
const changesOf = (record) => getGoalUpdate(record, FINAL).changes;

describe("getCourseGoal", () => {
    it("is the saved goal, 0 included, or else the rule's passing grade", () => {
        expect(getCourseGoal(subject({ goal: 88 }))).toBe(88);
        expect(getCourseGoal(subject({ goal: 0 }))).toBe(0);
        expect(getCourseGoal(subject({ goal: null }))).toBe(75);
        const record = subject({ goal: null });
        record.rule.settings = { passingGrade: 60 };
        expect(getCourseGoal(record)).toBe(60);
        expect(getCourseGoal({ ...record, targetGradeSandbox: undefined })).toBe(60);
    });
});

describe("followsGoal", () => {
    it("is true only for a term whose target follows", () => {
        const record = subject({ plans: { midterm: typed(80), finals: following(80) } });
        expect(followsGoal(record, "finals")).toBe(true);
        expect(followsGoal(record, "midterm")).toBe(false);
        expect(followsGoal(record, "prelim")).toBe(false);
        expect(followsGoal({ grades: {} }, "prelim")).toBe(false);
    });
});

describe("getFollowedTargets", () => {
    it("gives each open term that follows what the goal needs there", () => {
        const record = twoLeft({ midterm: following(80), finals: following(84.3) });
        expect(getFollowedTargets(record, 85)).toEqual([
            { term: "midterm", label: "Midterm", from: 80, to: 84.3 },
            { term: "finals", label: "Finals", from: 84.3, to: 84.3 },
        ]);
    });

    it("leaves out a typed target and a term that is done", () => {
        const record = subject({ plans: { midterm: following(80), finals: typed(70) } });
        expect(getFollowedTargets(record, 88)).toEqual([]);
    });

    it("leaves the targets as they are when the goal is reached or out of reach", () => {
        const record = subject({ plans: { finals: following(86) } });
        expect(getFollowedTargets(record, 50)).toEqual([]);
        expect(getFollowedTargets(record, 99)).toEqual([]);
        expect(getFollowedTargets(record, 90)).toEqual([
            { term: "finals", label: "Finals", from: 86, to: 92 },
        ]);
    });
});

describe("getGoalUpdate", () => {
    it("is null without a saved goal, a readable rule, or another term to plan", () => {
        expect(getGoalUpdate(subject({ goal: null }), FINAL)).toBeNull();
        expect(getGoalUpdate({ ...subject(), rule: null }, FINAL)).toBeNull();
        expect(getGoalUpdate({ ...subject(), canEdit: false }, FINAL)).toBeNull();
        expect(getGoalUpdate(inOnePeriod(subject()), FINAL)).toBeNull();
        expect(getGoalUpdate(undefined, FINAL)).toBeNull();
    });

    // The updates can be newer than the subjects the browser kept.
    it("is null until the subject says that the term is final", () => {
        const plans = { finals: following(70) };
        const late = subject({ plans, statuses: { prelim: "finalized" } });
        expect(getGoalUpdate(late, { changeId: CHANGE, term: "midterm" })).toBeNull();
        expect(getTargetMoves(late, { changeId: CHANGE, term: "midterm" })).toEqual([]);
        expect(getTargetMoves(late, FINAL)).toHaveLength(1);
    });

    it("says what the goal needs now", () => {
        const { plan, changes } = getGoalUpdate(subject(), FINAL);
        expect(plan).toMatchObject({ goal: 88, status: "required", required: 86 });
        // 90 is the sandbox's own start, not a target the student typed.
        expect(changes).toEqual([]);
    });

    it("moves a target that follows, until it's saved for this final term", () => {
        const moved = { term: "finals", label: "Finals", from: 84, to: 86, answer: "followed" };
        expect(changesOf(subject({ plans: { finals: following(84) } }))).toEqual([
            { ...moved, isSaved: false },
        ]);
        const goalChange = { changeId: CHANGE, from: 84, to: 86, answer: "followed" };
        expect(changesOf(subject({ plans: { finals: following(86, { goalChange }) } }))).toEqual([
            { ...moved, isSaved: true },
        ]);
    });

    it("moves it again when another term becomes final", () => {
        const goalChange = { changeId: CHANGE - 1, from: 80, to: 84, answer: "followed" };
        expect(changesOf(subject({ plans: { finals: following(84, { goalChange }) } }))).toEqual([
            {
                term: "finals",
                label: "Finals",
                from: 84,
                to: 86,
                answer: "followed",
                isSaved: false,
            },
        ]);
    });

    it("still has to save one that fits already, so later scores don't move it", () => {
        const fits = twoLeft({ finals: following(84.3) });
        expect(changesOf(fits)).toMatchObject([{ from: 84.3, to: 84.3, isSaved: false }]);

        // Midterm isn't final yet, but its scores now ask more of Finals.
        const goalChange = { changeId: CHANGE, from: 84.3, to: 84.3, answer: "followed" };
        const later = (extra) => {
            const record = twoLeft({ finals: following(84.3, extra) });
            record.grades.midterm = {
                Labs: [makeTask("m1", 100, 80)],
                Exam: [makeTask("m2", 100, 80)],
            };
            return record;
        };
        expect(changesOf(later())).toMatchObject([{ from: 84.3, to: 88.6 }]);
        expect(changesOf(later({ goalChange }))).toEqual([]);
    });

    it("asks before changing a typed target that is too low", () => {
        expect(changesOf(subject({ plans: { finals: typed(80) } }))).toEqual([
            { term: "finals", label: "Finals", from: 80, to: 86, answer: null, isSaved: false },
        ]);
        expect(changesOf(subject({ plans: { finals: typed(86) } }))).toEqual([]);
        expect(changesOf(subject({ plans: { finals: typed(95) } }))).toEqual([]);
    });

    it("keeps the answer, and doesn't ask twice", () => {
        const answered = (target, answer) =>
            changesOf(
                subject({
                    plans: {
                        finals: typed(target, {
                            goalChange: { changeId: CHANGE, from: 80, to: 86, answer },
                        }),
                    },
                }),
            );
        expect(answered(86, "changed")).toMatchObject([{ from: 80, to: 86, answer: "changed" }]);
        expect(answered(80, "kept")).toMatchObject([{ from: 80, to: 86, answer: "kept" }]);
        // The student has set another target since: neither is true any more.
        expect(answered(70, "changed")).toEqual([]);
        expect(answered(70, "kept")).toEqual([]);
    });

    it("leaves every target alone when the goal is reached or out of reach", () => {
        for (const goal of [50, 99]) {
            expect(changesOf(subject({ goal, plans: { finals: following(70) } }))).toEqual([]);
            expect(changesOf(subject({ goal, plans: { finals: typed(70) } }))).toEqual([]);
        }
    });

    it("covers two terms, each by itself", () => {
        expect(changesOf(twoLeft({ midterm: following(80), finals: typed(70) }))).toMatchObject([
            { term: "midterm", from: 80, to: 84.3, answer: "followed" },
            { term: "finals", from: 70, to: 84.3, answer: null },
        ]);
    });
});
