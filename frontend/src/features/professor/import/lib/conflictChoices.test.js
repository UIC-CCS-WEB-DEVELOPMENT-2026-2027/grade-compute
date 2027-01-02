import { expect, test } from "vitest";
import {
    OTHER,
    TYPED,
    getChoices,
    readDraft,
    toDraft,
} from "@/features/professor/import/lib/conflictChoices";

const SCORE = { type: "score", saved: 9, given: 7 };
const BAD_SCORE = { type: "badScore", given: "12", saved: null, maxScore: 10 };
const ITEMS = { type: "items", saved: 20, given: 15, savedScores: 3, savedAbove: 1 };
const NO_ITEMS = { type: "noItems", highest: 18 };
const STUDENT = {
    type: "student",
    suggested: [{ value: 901, name: "Ana Santos" }],
    others: [
        { value: 902, name: "Ben Cruz" },
        { value: 903, name: "Carla Reyes" },
    ],
};
const GROUP = {
    type: "group",
    suggested: [],
    others: [
        { value: "quizzes", name: "Quizzes" },
        { value: "exam", name: "Exam" },
    ],
};
const PLACE = {
    type: "place",
    suggested: [{ value: 5, name: "AT3", detail: "CO 2 › AT" }],
    others: [],
};
const DATE = { type: "date", taken: { "2026-08-17": "Aug 17 is already in Prelim." } };
const VALUE = { type: "value", title: "2" };
const MARK = { type: "mark", saved: "absent", given: "present", isEmpty: true };

const titlesOf = (conflict, facts) => getChoices(conflict, facts).map(({ title }) => title);
const read = (conflict, draft) =>
    readDraft(conflict, getChoices(conflict), { key: null, text: "", other: "", ...draft });

test("each conflict has its own choices", () => {
    expect(titlesOf(SCORE)).toEqual(["Keep 9", "Use 7"]);
    expect(titlesOf(BAD_SCORE)).toEqual(["Type the right score", "Leave it out"]);
    expect(titlesOf(ITEMS)).toEqual(["Keep 20", "Use 15"]);
    expect(titlesOf(NO_ITEMS)).toEqual(["Type the number of items", "Leave it out"]);
    expect(titlesOf(GROUP)).toEqual(["Choose the criterion", "Leave them out"]);
    expect(titlesOf(PLACE)).toEqual(["AT3", "Add it as a new task", "Leave it out"]);
    expect(titlesOf(STUDENT)).toEqual(["Ana Santos", "Another student", "Leave this row out"]);
    expect(titlesOf(DATE)).toEqual(["Choose the date", "Leave it out"]);
    expect(titlesOf(VALUE)).toEqual(["Present", "Late", "Absent", "Leave these cells out"]);
    expect(titlesOf(MARK)).toEqual(["Keep Absent", "Use Present"]);
});

test("an empty cell says that it counts as Present", () => {
    expect(getChoices(MARK)[1].lines).toEqual([
        "The cell in your file is empty, which counts as Present.",
    ]);
    expect(getChoices({ ...MARK, isEmpty: false })[1].lines).toEqual(["The mark in your file"]);
});

test("a date is a day the class and the file don't use yet", () => {
    const type = (text) => read(DATE, { key: TYPED, text });
    expect(type("2026-12-02").answer).toEqual({ action: "type", value: "2026-12-02" });
    expect(type("")).toEqual({ answer: null, error: "Choose the date of the session." });
    expect(type("0002-12-02").error).toBe("Choose the date of the session.");
    expect(type("2026-08-17")).toEqual({ answer: null, error: "Aug 17 is already in Prelim." });
    expect(toDraft(DATE, { action: "type", value: "2026-12-02" })).toMatchObject({
        key: TYPED,
        text: "2026-12-02",
    });
});

test("what a value means is one press", () => {
    const answer = { action: "pick", value: "late" };
    expect(read(VALUE, { key: "pick:late" }).answer).toEqual(answer);
    expect(toDraft(VALUE, answer).key).toBe("pick:late");
});

test("a choice says what it does", () => {
    const facts = { keep: ["Saved on Nov 2"], use: ["In your file"] };
    expect(getChoices(SCORE, facts).map(({ lines }) => lines)).toEqual([
        ["Saved on Nov 2"],
        ["In your file"],
    ]);
    expect(getChoices(ITEMS)[1].lines).toEqual([
        "The number of items in your file",
        "The percentage of 3 saved scores changes.",
        "1 saved score is above 15, so you will have to correct it.",
    ]);
    expect(getChoices({ ...ITEMS, savedScores: 0, savedAbove: 0 })[1].lines).toHaveLength(1);
    expect(getChoices({ ...BAD_SCORE, saved: 8 })[1].lines).toEqual(["The saved score, 8, stays."]);
    expect(getChoices(NO_ITEMS)[0].lines).toEqual(["The highest score in your file is 18."]);
});

test("nothing is chosen at first, and an earlier answer is", () => {
    expect(toDraft(SCORE, null)).toEqual({ key: null, text: "", other: "" });
    expect(read(SCORE, {})).toEqual({ answer: null, error: null });
    const back = (conflict, answer) => read(conflict, toDraft(conflict, answer)).answer;
    for (const [conflict, answer] of [
        [SCORE, { action: "use" }],
        [BAD_SCORE, { action: "type", value: "8" }],
        [STUDENT, { action: "pick", value: 901 }],
        [STUDENT, { action: "pick", value: 903 }],
        [GROUP, { action: "pick", value: "exam" }],
        [PLACE, { action: "new" }],
    ]) {
        expect(back(conflict, answer)).toEqual(answer);
    }
});

test("a typed score is a whole number up to the number of items", () => {
    const type = (text) => read(BAD_SCORE, { key: TYPED, text });
    expect(type(" 10 ").answer).toEqual({ action: "type", value: "10" });
    expect(type("0").answer).toEqual({ action: "type", value: "0" });
    for (const text of ["", "11", "7.5", "-1", "ten"]) {
        expect(type(text)).toEqual({
            answer: null,
            error: "Type a whole number from 0 to 10.",
        });
    }
});

test("a typed number of items is one a task can have", () => {
    const type = (text) => read(NO_ITEMS, { key: TYPED, text });
    expect(type("20").answer).toEqual({ action: "type", value: "20" });
    for (const text of ["0", "2.5", "100001"]) {
        expect(type(text).error).toBe("Type a whole number from 1 to 100000.");
    }
});

test("the list needs one of its own", () => {
    expect(read(STUDENT, { key: OTHER, other: "902" }).answer).toEqual({
        action: "pick",
        value: 902,
    });
    expect(read(STUDENT, { key: OTHER }).error).toBe("Choose one from the list.");
});
