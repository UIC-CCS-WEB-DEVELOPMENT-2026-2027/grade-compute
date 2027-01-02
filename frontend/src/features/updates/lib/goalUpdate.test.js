// What a final term's update adds for a student with a goal for the course
// (F2a, T-JM-214).
import { describe, expect, it } from "vitest";
import { makeTermsEnrolment, makeUpdate } from "@/test/apiFixtures.js";
import { describeFinal, getNewestFinals } from "./goalUpdate.js";

const move = (changeId, kind, term, extra) =>
    makeUpdate({ kind, term, changeId, courseFinal: false, ...extra });

describe("getNewestFinals", () => {
    const ids = (finals) => [...finals].map(([id, { changeId }]) => [id, changeId]);

    // The newest first, as the API gives them.
    it("is the last term that became final in each subject", () => {
        const finals = getNewestFinals([
            move(9, "released", "finals"),
            move(8, "finalized", "midterm"),
            move(5, "finalized", "prelim"),
            move(4, "finalized", "prelim", { enrolmentId: 102 }),
            makeUpdate(),
        ]);
        expect(ids(finals)).toEqual([
            [101, 8],
            [102, 4],
        ]);
        expect(finals.get(101).term).toBe("midterm");
    });

    it("leaves out one reopened since, and doesn't go back to an older one", () => {
        const older = move(5, "finalized", "prelim");
        const newest = move(8, "finalized", "midterm");
        expect(ids(getNewestFinals([move(9, "reopened", "midterm"), newest, older]))).toEqual([]);
        expect(ids(getNewestFinals([move(9, "reopened", null), newest, older]))).toEqual([]);
        // Another term's reopening changes nothing for this one.
        expect(ids(getNewestFinals([move(9, "reopened", "prelim"), newest, older]))).toEqual([
            [101, 8],
        ]);
    });

    it("leaves out a course with nothing left to plan", () => {
        expect(
            ids(
                getNewestFinals([
                    move(9, "finalized", "finals", { courseFinal: true }),
                    move(8, "finalized", "midterm"),
                ]),
            ),
        ).toEqual([]);
    });
});

describe("describeFinal", () => {
    const nothing = { Labs: [], Exam: [] };
    const CHANGE = 12;
    const update = move(CHANGE, "finalized", "midterm");
    // Prelim's official grade is 86.4 and Midterm's 91.6: 88% for the course
    // needs 86 in Finals.
    const subject = (finals, { goal = 88, ...statuses } = {}) => ({
        ...makeTermsEnrolment(
            { prelim: "finalized", midterm: "finalized", ...statuses },
            { finals: nothing },
        ),
        targetGradeSandbox: { courseGoal: goal, terms: { finals } },
    });
    // Only Midterm is final: 85% for the course needs 81.7 in both other terms.
    const twoLeft = (terms) => ({
        ...makeTermsEnrolment({ midterm: "finalized" }, { prelim: nothing, finals: nothing }),
        targetGradeSandbox: { courseGoal: 85, terms },
    });
    const typed = (target, answer) => ({
        sandboxDesiredFinalGrade: target,
        ...(answer && { goalChange: { changeId: CHANGE, from: 80, to: 86, answer } }),
    });
    const say = (enrolment, newest = update) => describeFinal(update, enrolment, newest);
    const FINAL = "Your Midterm grade in IT101 is final: 91.6%.";
    const NEED = `${FINAL} To reach 88%, you now need 86% in Finals.`;

    it("gives the grade and what the goal needs now", () => {
        expect(say(subject())).toEqual({ text: NEED, question: null });
    });

    it("says that the target changed once it has", () => {
        const following = (target, goalChange) => ({
            sandboxDesiredFinalGrade: target,
            followsGoal: true,
            goalChange,
        });
        expect(say(subject(following(84)))).toEqual({ text: NEED, question: null });
        const goalChange = { changeId: CHANGE, from: 84, to: 86, answer: "followed" };
        expect(say(subject(following(86, goalChange)))).toEqual({
            text: `${NEED} Your Finals target changed from 84% to 86%.`,
            question: null,
        });
    });

    it("asks about a typed target that is too low", () => {
        expect(say(subject(typed(80)))).toEqual({
            text: NEED,
            question: {
                text: "Change your Finals target from 80% to 86%?",
                change: "Change to 86%",
                keep: "Keep 80%",
                changes: [expect.objectContaining({ term: "finals", from: 80, to: 86 })],
            },
        });
    });

    it("says what the student answered", () => {
        expect(say(subject(typed(86, "changed")))).toEqual({
            text: `${NEED} Your Finals target changed from 80% to 86%.`,
            question: null,
        });
        expect(say(subject(typed(80, "kept")))).toEqual({
            text: `${NEED} You kept 80% for Finals.`,
            question: null,
        });
    });

    it("says when the goal is reached or out of reach", () => {
        expect(say(subject(typed(80), { goal: 50 }))).toEqual({
            text: `${FINAL} You've already reached 50%, whatever you score next.`,
            question: null,
        });
        expect(say(subject(typed(80), { goal: 95 }))).toEqual({
            text: `${FINAL} 95% is out of reach. The highest final grade you can still get is 92.67%.`,
            question: null,
        });
    });

    it("asks once about two terms", () => {
        expect(say(twoLeft({ prelim: typed(80), finals: typed(70) }))).toEqual({
            text: `${FINAL} To reach 85%, you now need an average of 81.7% in Prelim and Finals.`,
            question: {
                text: "Change your Prelim target from 80% to 81.7% and your Finals target from 70% to 81.7%?",
                change: "Change both",
                keep: "Keep both",
                changes: [
                    expect.objectContaining({ term: "prelim" }),
                    expect.objectContaining({ term: "finals" }),
                ],
            },
        });
    });

    it("says what was kept in two terms in one sentence", () => {
        const kept = (from) => ({
            sandboxDesiredFinalGrade: from,
            goalChange: { changeId: CHANGE, from, to: 81.7, answer: "kept" },
        });
        expect(say(twoLeft({ prelim: kept(80), finals: kept(70) })).text).toContain(
            "You kept 80% for Prelim and 70% for Finals.",
        );
    });

    it("gives only the grade once it isn't the newest", () => {
        expect(say(subject(typed(80)), move(13, "finalized", "prelim"))).toEqual({
            text: FINAL,
            question: null,
        });
        expect(describeFinal(update, subject(typed(80)), undefined)).toEqual({
            text: FINAL,
            question: null,
        });
    });

    it("gives no number for a term with no official grade", () => {
        const enrolment = subject();
        enrolment.grades.midterm = nothing;
        expect(say(enrolment).text).toMatch(/^Your Midterm grade in IT101 is final\. To reach 88%/);
    });

    it("leaves it to the usual sentence without a saved goal, or once it's reopened", () => {
        expect(say(subject(typed(80), { goal: null }))).toBeNull();
        expect(say(subject(typed(80), { midterm: "under_review" }))).toBeNull();
        expect(say(undefined)).toBeNull();
        expect(describeFinal({ ...update, courseFinal: true }, subject(), update)).toBeNull();
        expect(describeFinal(move(CHANGE, "released", "midterm"), subject(), update)).toBeNull();
    });
});
