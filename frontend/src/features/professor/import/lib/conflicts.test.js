import { describe, expect, it } from "vitest";
import {
    askAlike,
    describeAnswered,
    describeChoices,
    getAlike,
    getNextConflict,
    getProgress,
} from "@/features/professor/import/lib/conflicts";

const score = (id, answer = null, values) => ({
    id,
    kind: "scores",
    type: "score",
    title: "Ana Santos",
    taskName: "TLA.4",
    saved: 8,
    given: "9",
    answer,
    ...values,
});
const student = (id, suggested, answer = null) => ({
    id,
    kind: "students",
    type: "student",
    title: id,
    detail: "row 4 in Prelim",
    suggested: suggested.map((value) => ({ value, name: `Student ${value}` })),
    others: [],
    answer,
});
const task = (id, type, values) => ({
    id,
    kind: "tasks",
    type,
    title: id,
    detail: "Prelim",
    suggested: [],
    others: [],
    answer: null,
    ...values,
});
const date = (id, answer = null) => ({
    id,
    kind: "dates",
    type: "date",
    title: id,
    detail: "Prelim",
    answer,
});
const value = (id, answer = null) => ({ id, kind: "values", type: "value", title: id, answer });
const mark = (id, answer = null, more) => ({
    id,
    kind: "marks",
    type: "mark",
    title: "Ana Santos",
    heldOn: "2026-08-17",
    saved: "absent",
    given: "present",
    answer,
    ...more,
});
const KEEP = { action: "keep" };
const idsOf = (alike) => alike.map(({ conflict, answer }) => [conflict.id, answer.value]);

describe("the queue", () => {
    it("goes through tasks, then students, then scores", () => {
        const conflicts = [score("a"), student("b", [1]), task("c", "items")];
        expect(getNextConflict(conflicts).id).toBe("c");
        expect(getNextConflict(conflicts.slice(0, 2)).id).toBe("b");
        expect(getNextConflict([score("a", KEEP), score("b")]).id).toBe("b");
        expect(getNextConflict([score("a", KEEP)])).toBeNull();
    });

    it("goes through the attendance after the scores: dates, what marks mean, marks", () => {
        const conflicts = [mark("m"), value("2"), date("12/2"), score("s")];
        const order = [];
        for (let next = getNextConflict(conflicts); next; next = getNextConflict(conflicts)) {
            order.push(next.id);
            next.answer = KEEP;
        }
        expect(order).toEqual(["s", "12/2", "2", "m"]);
        expect(getProgress([date("a"), mark("m")], date("a")).label).toBe("Attendance dates");
    });

    it("comes back to the postponed ones last, in their order", () => {
        const conflicts = [score("a"), score("b"), score("c")];
        expect(getNextConflict(conflicts, ["a"]).id).toBe("b");
        expect(getNextConflict(conflicts, ["b", "c", "a"]).id).toBe("b");
        // A postponed task still comes before the scores.
        expect(getNextConflict([score("a"), task("t", "items")], ["t"]).id).toBe("t");
    });

    it("counts one kind at a time", () => {
        const conflicts = [
            score("a", KEEP),
            score("b", KEEP),
            score("c"),
            score("d"),
            score("e"),
            student("s", [1], { action: "leave" }),
        ];
        expect(getProgress(conflicts, conflicts[2])).toEqual({
            label: "Scores",
            number: 3,
            total: 5,
            left: 2,
        });
        const last = [score("a", KEEP), score("b")];
        expect(getProgress(last, last[1])).toMatchObject({ number: 2, total: 2, left: 0 });
    });
});

describe("doing the same", () => {
    it("keeps or uses the scores that differ, not the ones that can't be used", () => {
        const conflicts = [
            score("a"),
            score("b"),
            score("c", KEEP),
            score("d", null, { type: "badScore" }),
            score("e"),
        ];
        expect(idsOf(getAlike(conflicts, conflicts[0], KEEP))).toEqual([
            ["b", undefined],
            ["e", undefined],
        ]);
        expect(getAlike(conflicts, conflicts[3], { action: "leave" })).toEqual([]);
    });

    it("never types one student's score for another", () => {
        const conflicts = ["a", "b"].map((id) => score(id, null, { type: "badScore" }));
        expect(getAlike(conflicts, conflicts[0], { action: "type", value: "7" })).toEqual([]);
        expect(getAlike(conflicts, conflicts[0], { action: "leave" })).toHaveLength(1);
    });

    it("chooses the suggested students where there is one, never one twice", () => {
        const conflicts = [
            student("a", [1]),
            student("b", [2]),
            student("c", [3, 4]),
            student("d", [1]),
            student("e", [2]),
            student("f", []),
        ];
        const pick = { action: "pick", value: 1 };
        expect(idsOf(getAlike(conflicts, conflicts[0], pick))).toEqual([["b", 2]]);
        // Somebody else than the suggested one says nothing about the others.
        expect(getAlike(conflicts, conflicts[0], { action: "pick", value: 9 })).toEqual([]);
        expect(getAlike(conflicts, conflicts[0], { action: "leave" })).toHaveLength(5);
    });

    it("uses one criterion for the same heading in the other terms", () => {
        const conflicts = [
            task("1", "group", { title: "Recitation" }),
            task("2", "group", { title: "RECITATIONS" }),
            task("3", "group", { title: "Projects" }),
        ];
        const pick = { action: "pick", value: "c1" };
        expect(idsOf(getAlike(conflicts, conflicts[0], pick))).toEqual([["2", "c1"]]);
    });

    it("uses one number of items where no score is above it", () => {
        const conflicts = [
            task("1", "noItems", { highest: 18 }),
            task("2", "noItems", { highest: 20 }),
            task("3", "noItems", { highest: 25 }),
        ];
        const answer = { action: "type", value: "20" };
        expect(idsOf(getAlike(conflicts, conflicts[0], answer))).toEqual([["2", "20"]]);
    });

    it("leaves dates out together, but never types one date or meaning for another", () => {
        const dates = [date("12/2"), date("12/9")];
        expect(getAlike(dates, dates[0], { action: "type", value: "2026-12-02" })).toEqual([]);
        expect(getAlike(dates, dates[0], { action: "leave" })).toHaveLength(1);
        const values = [value("2"), value("x")];
        expect(getAlike(values, values[0], { action: "pick", value: "late" })).toEqual([]);
        const marks = [mark("a"), mark("b"), score("c")];
        expect(idsOf(getAlike(marks, marks[0], KEEP))).toEqual([["b", undefined]]);
    });

    it("asks in words that fit", () => {
        expect(askAlike(mark("a"), KEEP, 3)).toBe("Keep the saved mark for these 3?");
        expect(askAlike(mark("a"), { action: "use" }, 1)).toBe(
            "Use your file's mark for this one?",
        );
        expect(askAlike(score("a"), KEEP, 3)).toBe("Keep the saved score for these 3?");
        expect(askAlike(score("a"), { action: "use" }, 1)).toBe(
            "Use your file's score for this one?",
        );
        expect(askAlike(task("a", "place"), { action: "new" }, 2)).toBe(
            "Add these 2 as new tasks too?",
        );
        expect(askAlike(task("a", "place"), { action: "new" }, 1)).toBe(
            "Add this one as a new task too?",
        );
        expect(askAlike(student("a", [1]), { action: "leave" }, 4)).toBe("Leave these 4 out too?");
    });
});

describe("what was chosen", () => {
    it("says what each answer does", () => {
        expect(describeAnswered(score("a"), KEEP)).toEqual({
            title: "Ana Santos, TLA.4",
            text: "Keep 8, not 9",
        });
        expect(describeAnswered(student("Santos, A.", [1]), { action: "pick", value: 1 })).toEqual({
            title: "Santos, A. (row 4 in Prelim)",
            text: "Student 1",
        });
        expect(
            describeAnswered(score("a", null, { type: "badScore", given: "12" }), {
                action: "type",
                value: "10",
            }).text,
        ).toBe("Use 10, not 12");
    });

    it("says what was chosen for dates and marks", () => {
        const typed = { action: "type", value: "2026-12-02" };
        const leave = { action: "leave" };
        expect(describeAnswered(date("12/2"), typed)).toEqual({
            title: "12/2 (Prelim)",
            text: "Dec 2",
        });
        expect(describeAnswered(date("12/2"), leave).text).toBe("Leave it out");
        expect(describeAnswered(value("2"), { action: "pick", value: "late" })).toEqual({
            title: "2",
            text: "Late",
        });
        expect(describeAnswered(value("2"), leave).text).toBe("Leave these cells out");
        expect(describeAnswered(mark("m"), { action: "use" })).toEqual({
            title: "Ana Santos, Aug 17",
            text: "Use Present, not Absent",
        });
        expect(
            describeChoices([
                mark("a", KEEP),
                mark("b", { action: "use" }),
                mark("c", { action: "use" }),
                date("d", typed),
                date("e", leave),
                value("f", { action: "pick", value: "late" }),
                value("g", leave),
            ]),
        ).toBe(
            "All 7 resolved. Kept 1 saved mark, used 2 marks from your file, chose 1 date, left out 1 date, and settled 2 questions about marks.",
        );
    });

    it("sums it up", () => {
        const bad = { type: "badScore" };
        const conflicts = [
            ...["a", "b", "c", "d"].map((id) => score(id, KEEP)),
            ...["e", "f"].map((id) => score(id, { action: "use" })),
            ...["g", "h"].map((id) => score(id, { action: "type", value: "7" }, bad)),
            student("i", [1], { action: "pick", value: 1 }),
            student("j", [2], { action: "pick", value: 2 }),
        ];
        expect(describeChoices(conflicts)).toBe(
            "All 10 resolved. Kept 4 saved scores, used 2 scores from your file, corrected 2 scores, and matched 2 students.",
        );
        expect(
            describeChoices([
                task("t", "group", { tasks: ["A", "B"], answer: { action: "leave" } }),
                task("u", "items", { answer: KEEP }),
            ]),
        ).toBe("All 2 resolved. Settled 1 question about tasks and left out 2 tasks.");
        expect(describeChoices([score("a", KEEP)])).toBe(
            "1 conflict resolved. Kept 1 saved score.",
        );
        expect(describeChoices([])).toBe("");
    });
});
