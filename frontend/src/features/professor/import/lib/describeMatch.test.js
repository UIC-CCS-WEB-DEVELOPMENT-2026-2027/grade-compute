import { expect, test } from "vitest";
import {
    describeResult,
    describeScores,
    describeStudents,
    describeTasks,
    describeWaiting,
    isSameAsClass,
} from "@/features/professor/import/lib/describeMatch";

const leaf = { path: ["CO 1", "AT"] };
const task = (id, state, more) => ({
    id,
    title: id,
    name: id,
    state,
    path: ["CO 1"],
    leaf,
    maxScore: 10,
    isRenamed: false,
    ...more,
});
const makeMatch = (...tasks) => ({
    parts: [{ id: "a", name: "Prelim", tasks }],
    conflicts: [],
});
const textsOf = (lists) =>
    Object.fromEntries(lists.map(({ title, items }) => [title, items.map(({ text }) => text)]));

test("tasks: what is there, new, renamed, waiting and left out", () => {
    const { summary, lists, noPlace, empty } = describeTasks(
        makeMatch(
            task("Quiz 1", "existing"),
            task("AT1", "new", { name: "AT9", isRenamed: true }),
            task("Week 1", "unclear"),
            task("Week 2", "unclear"),
            task("Poster", "left"),
            task("Bonus", "noPlace", { path: ["Extra"] }),
            task("Bonus 2", "noPlace", { path: ["Extra"] }),
            task("Quiz 2", "empty"),
            task("Notes", "blank"),
        ),
    );
    expect(summary).toBe(
        "1 already in your class, 1 new, 1 renamed, 2 need your choice, 1 left out",
    );
    expect(textsOf(lists)).toEqual({
        New: ["AT9, CO 1 › AT, 10 items"],
        "Renamed, because your file uses a name more than once": ["AT1 under CO 1 → AT9"],
        "Already in your class": ["Quiz 1"],
        "Left out": ["Poster"],
    });
    expect(noPlace).toEqual(["Extra"]);
    expect(empty).toEqual([{ id: "Quiz 2", name: "Quiz 2" }]);
    expect(describeTasks(makeMatch()).summary).toBe("None to import");
});

test("tasks the record doesn't show are named, with what their names changed", () => {
    const match = makeMatch(
        task("AT1", "new", { name: "AT3", isRenamed: true, isTaken: true }),
        task("AT2", "new", { name: "AT4", isRenamed: true, isTaken: true }),
        task("Quiz 1", "new", { name: "Quiz 2", isRenamed: true }),
    );
    match.parts[0].hidden = ["AT1", "AT2"];
    const { lists, hidden } = describeTasks(match);
    expect(textsOf(lists)).toMatchObject({
        "Renamed, because your file uses a name more than once": ["Quiz 1 under CO 1 → Quiz 2"],
        "Renamed, because a task that isn't shown has the name": [
            "AT1 under CO 1 → AT3",
            "AT2 under CO 1 → AT4",
        ],
    });
    expect(hidden).toBe(
        "Your class has 2 tasks under criteria its rule no longer has: AT1 and AT2 in Prelim. They aren't shown or counted, and the import leaves them as they are.",
    );
    match.parts[0].hidden = ["AT1"];
    expect(describeTasks(match).hidden).toBe(
        "Your class has a task under a criterion its rule no longer has: AT1 in Prelim. It isn't shown or counted, and the import leaves it as it is.",
    );
    match.parts[0].hidden = [];
    expect(describeTasks(match).hidden).toBe("");
});

test("tasks say their sheet when there are more", () => {
    const match = {
        parts: [
            { id: "a", name: "Prelim", tasks: [task("Quiz 1", "new")] },
            { id: "b", name: "Midterm", tasks: [task("Quiz 1", "new")] },
            { id: "c", name: "Finals" },
        ],
        conflicts: [],
    };
    expect(textsOf(describeTasks(match).lists).New).toEqual([
        "Quiz 1, CO 1 › AT, 10 items (Prelim)",
        "Quiz 1, CO 1 › AT, 10 items (Midterm)",
    ]);
});

test("the groups whose criterion isn't clear, once each, until one is chosen", () => {
    const group = (title, answer = null) => ({ type: "group", title, answer });
    const match = {
        ...makeMatch(),
        conflicts: [
            group("Recitation"),
            group("Recitation"),
            group("Essays", { action: "leave" }),
            { type: "items", title: "Quiz 1", answer: null },
        ],
    };
    expect(describeTasks(match).unclear).toEqual(["Recitation"]);
});

test("a ticked task stays in the list it was ticked in", () => {
    const match = makeMatch(task("Quiz 2", "new"));
    expect(describeTasks(match, ["Quiz 2"]).empty).toEqual([{ id: "Quiz 2", name: "Quiz 2" }]);
});

test("students: matched, not joined, gone, waiting, and rows with no name", () => {
    const student = (name, state, entry) => ({ id: name, name, state, entry });
    const { summary, lists, nameless } = describeStudents({
        students: [
            student("Santos, Ana", "matched", { name: "Ana Santos" }),
            student("Ben Cruz", "matched", { name: "Ben Cruz" }),
            student("Lim, Ella", "notJoined"),
            student("Diaz, Dino", "left"),
            student("Reyes, C.", "unclear"),
            student("Test", "skipped"),
        ],
        nameless: [
            { name: "Prelim", rows: [48, 49] },
            { name: "Midterm", rows: [50] },
        ],
    });
    expect(summary).toBe(
        "2 matched, 1 hasn't joined, 1 no longer in this class, 1 needs your choice, 1 left out",
    );
    expect(textsOf(lists)).toEqual({
        "Haven't joined": ["Lim, Ella"],
        "No longer in this class": ["Diaz, Dino"],
        "Left out": ["Test"],
        Matched: ["Santos, Ana → Ana Santos", "Ben Cruz"],
    });
    expect(nameless).toBe(
        "Rows 48 and 49 in Prelim have scores but no name. Row 50 in Midterm has scores but no name.",
    );
    expect(describeStudents({ students: [], nameless: [] })).toEqual({
        summary: "None in your file",
        lists: [],
        nameless: "",
    });
});

test("scores by student, for each sheet", () => {
    const cell = (entryId, taskId, score, state = "new") => ({ entryId, taskId, score, state });
    const match = {
        parts: [
            { id: "a", name: "Prelim", tasks: [task("a1", "new", { name: "Quiz 1" })] },
            { id: "b", name: "Midterm", tasks: [task("b1", "new", { name: "Quiz 1" })] },
        ],
        cells: [
            cell(1, "a1", 9),
            cell(1, "b1", 8, "used"),
            cell(2, "b1", 7, "typed"),
            cell(2, "a1", 5, "same"),
            cell(3, "a1", 5, "kept"),
            cell(3, "b1", 12, "unusable"),
            cell(4, "b1", 6, "different"),
        ],
    };
    const roster = [
        { id: 2, name: "Ben Cruz" },
        { id: 1, name: "Ana Santos" },
    ];
    const { summary, lists } = describeScores(match, { roster });
    expect(summary).toBe("3 new, 1 the same as in your class, 2 need your choice, 1 not used");
    expect(textsOf(lists)).toEqual({
        "New scores in Prelim": ["Ana Santos. Quiz 1: 9"],
        "New scores in Midterm": ["Ben Cruz. Quiz 1: 7", "Ana Santos. Quiz 1: 8"],
    });
    expect(describeScores({ parts: [], cells: [] }, { roster })).toEqual({
        summary: "None to import",
        lists: [],
    });
});

test("what waits, and what goes in", () => {
    const wait = (...kinds) => describeWaiting(kinds.map((kind) => ({ kind })));
    expect(wait("scores")).toBe("1 conflict needs your choice: 1 score.");
    expect(wait("scores", "students", "scores")).toBe(
        "3 conflicts need your choice: 1 student and 2 scores.",
    );
    expect(wait("marks", "values", "dates", "marks")).toBe(
        "4 conflicts need your choice: 1 date, 1 attendance value, and 2 attendance marks.",
    );
    expect(describeResult({ scores: 0, newSessions: 2, marks: 80 })).toBe(
        "This adds 2 dates and 80 attendance marks.",
    );
    expect(describeResult({ scores: 540, newTasks: 3, changedTasks: 1 })).toBe(
        "This adds 540 scores and 3 new tasks and changes the number of items of 1 task.",
    );
    expect(describeResult({ scores: 1, newTasks: 0, changedTasks: 0 })).toBe("This adds 1 score.");
    expect(describeResult({ scores: 0, newTasks: 0, changedTasks: 0 })).toBe("");
});

test("a file is the same as the class only when nothing in either is missing or different", () => {
    const quiz = { ...task("Quiz 1", "existing", { savedMaxScore: 10 }), ref: 7 };
    const ana = { state: "matched", entry: { id: 1 }, rows: { a: 5 } };
    const same = {
        parts: [
            {
                id: "a",
                term: "prelim",
                state: "ready",
                tasks: [quiz, { ...task("Empty", "blank"), ref: null }],
            },
        ],
        students: [ana],
        nameless: [],
        cells: [{ state: "same" }],
        attendance: { isOff: false, dates: [], marks: [] },
    };
    const saved = { "1:7": { saved: 9 } };
    const isSame = (changes, savedCells = saved, more = {}) =>
        isSameAsClass({ ...same, ...changes }, { savedCells, ...more });
    expect(isSame({})).toBe(true);
    expect(isSame({ cells: [] }, { "1:7": { saved: null } })).toBe(true);

    expect(isSame({ cells: [] })).toBe(false); // the class has a score the file hasn't
    expect(isSame({ cells: [{ state: "new" }] })).toBe(false);
    expect(isSame({ nameless: [9] })).toBe(false);
    expect(isSame({ students: [ana, { state: "left", rows: { a: 6 } }] })).toBe(false);
    const withPart = (more) => isSame({ parts: [{ ...same.parts[0], ...more }] });
    expect(withPart({ state: "closed" })).toBe(false);
    expect(withPart({ tasks: [{ ...quiz, state: "new" }] })).toBe(false);
    expect(withPart({ tasks: [{ ...quiz, savedMaxScore: 20 }] })).toBe(false);

    const withMarks = (attendance, savedMarks = { "1:70": "late" }) =>
        isSame({ attendance: { ...same.attendance, ...attendance } }, saved, {
            sessions: [{ id: 70, term: "prelim" }],
            savedMarks,
        });
    const marks = [{ state: "same" }];
    const dates = [{ state: "existing" }, { state: "blank" }];
    expect(withMarks({ dates, marks })).toBe(true);
    expect(withMarks({ dates: [], marks: [] }, {})).toBe(true);
    expect(withMarks({ dates: [], marks: [] })).toBe(false); // only the class has marks
    expect(withMarks({ dates, marks: [{ state: "new" }] })).toBe(false);
    expect(withMarks({ dates: [{ state: "undated" }], marks })).toBe(false);
    expect(withMarks({ isOff: true }, {})).toBe(false);
});
