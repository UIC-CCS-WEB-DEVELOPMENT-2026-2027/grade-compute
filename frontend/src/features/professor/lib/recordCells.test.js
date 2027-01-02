// What each cell of a term's sheet shows (T-JM-200): its text, why it was
// refused, and its marks, for the headings and for one student's row.
import { describe, expect, it } from "vitest";
import {
    EMPTY_EDITS,
    addNewTask,
    editScore,
    editTask,
    getRecordTasks,
    getSheetColumns,
} from "./record";
import { getRecordSessions } from "./recordAttendance";
import {
    createKeep,
    getAddLabel,
    getHeadingCells,
    getOwnChanges,
    getStudentCells,
} from "./recordCells";
import { getGridLayout } from "./recordGrid";

const RULE = {
    criteria: [
        { id: "labs", name: "Labs", weight: 0.6, children: [] },
        { id: "exam", name: "Exam", weight: 0.4, children: [] },
    ],
    effectiveMultipliers: { labs: 0.6, exam: 0.4 },
};
const task = (id, criterionKey, title, sequenceNumber = id) => ({
    id,
    term: "prelim",
    criterionKey,
    sequenceNumber,
    title,
    maxScore: 50,
});
const TASKS = [task(1, "labs", "Lab 1"), task(2, "labs", "Lab 2"), task(3, "exam", "Exam 1")];
const SESSIONS = [{ id: 5, term: "prelim", heldOn: "2026-10-01", marks: { 10: "late" } }];
const SETTINGS = { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 };
const NO_ERRORS = { tasks: {}, cells: {}, sessions: {}, marks: {} };

function sheetOf(edits = EMPTY_EDITS, { readOnly = false } = {}) {
    const recordTasks = getRecordTasks(TASKS, edits);
    const sessions = getRecordSessions(SESSIONS, edits);
    const { columns } = getGridLayout({
        columns: getSheetColumns(RULE, recordTasks, "prelim", new Set(), { readOnly }),
        sessions: [...sessions, ...(readOnly ? [] : [{ placeholder: true }])],
        rowIds: [10],
        itemsBelow: false,
        withOutcomes: false,
        readOnly,
    });
    return { columns, recordTasks };
}

const studentCells = (edits, extra = {}) =>
    getStudentCells({
        student: { id: 10, name: "Ana Cruz" },
        values: [90, null, 80, 90, 80, 86],
        attendance: { absences: 0.5, status: "Active" },
        columns: sheetOf(edits).columns,
        edits,
        savedCells: { "10:1": { saved: 45 }, "10:3": { saved: 40 } },
        savedMarks: { "10:5": "late" },
        settings: SETTINGS,
        errors: NO_ERRORS,
        changeCounts: new Map(),
        asked: new Set(),
        ...extra,
    });

describe("getStudentCells", () => {
    it("gives each cell's text, saved or typed, and the computed columns'", () => {
        const cells = studentCells(editScore(EMPTY_EDITS, "10:2", "38"));
        expect(cells.name.text).toBe("Ana Cruz");
        expect(cells["task:1"]).toMatchObject({ text: "45", unsaved: false, error: "" });
        expect(cells["task:2"]).toMatchObject({ text: "38", unsaved: true });
        expect(cells["computed:0"].text).toBe("90");
        expect(cells["computed:1"].text).toBe("—");
        expect(cells["session:5"]).toMatchObject({ text: "0.5", present: false });
        expect(cells.absences.text).toBe("0.5");
        expect(cells.status.text).toBe("Active");
        // The + columns hold no value.
        expect(cells["add:+prelim:labs"]).toBeUndefined();
    });

    it("isn't unsaved when the saved score is typed again", () => {
        expect(studentCells(editScore(EMPTY_EDITS, "10:1", "45"))["task:1"].unsaved).toBe(false);
    });

    it("carries a refused score's message, a score's changes and its question", () => {
        const cells = studentCells(editScore(EMPTY_EDITS, "10:1", "60"), {
            errors: { ...NO_ERRORS, cells: { "10:1": "Enter a score between 0 and 50." } },
            changeCounts: new Map([["10:1", 2]]),
            asked: new Set(["10:3"]),
        });
        expect(cells["task:1"]).toMatchObject({
            error: "Enter a score between 0 and 50.",
            changes: 2,
            question: false,
        });
        expect(cells["task:3"]).toMatchObject({ changes: 0, question: true });
    });

    it("leaves a deleted task's score as it was, without a message or a mark", () => {
        const edits = { ...editScore(EMPTY_EDITS, "10:1", "60"), deletedTasks: { 1: true } };
        const cells = studentCells(edits, {
            errors: { ...NO_ERRORS, cells: { "10:1": "Enter a score between 0 and 50." } },
        });
        expect(cells["task:1"]).toMatchObject({ text: "60", error: "", unsaved: false });
    });

    it("says a present mark is present, and an unsaved one unsaved", () => {
        const cells = studentCells({ ...EMPTY_EDITS, marks: { "10:5": "p" } });
        expect(cells["session:5"]).toMatchObject({ text: "0", present: true, unsaved: true });
    });
});

const headings = (edits = EMPTY_EDITS, { errors = NO_ERRORS, readOnly = false } = {}) => {
    const { columns, recordTasks } = sheetOf(edits, { readOnly });
    return getHeadingCells({
        columns,
        errors,
        readOnly,
        termLabel: "Prelim",
        addLabel: (column) =>
            getAddLabel(column, {
                recordTasks,
                rule: RULE,
                term: "prelim",
                meeting: { kind: "today", date: "2026-11-11" },
            }),
    });
};

describe("getHeadingCells", () => {
    it("names each column and gives its Number of items", () => {
        const { title, items } = headings();
        expect(title["task:1"]).toMatchObject({ text: "Lab 1", menu: true, unsaved: false });
        expect(items["task:1"]).toMatchObject({ text: "50", unsaved: false });
        expect(title["computed:0"].text).toBe("Lab 1 %");
        expect(items["computed:3"].text).toBe("60%");
        expect(title["computed:5"]).toMatchObject({ text: "Prelim grade", menu: true });
        expect(title["session:5"]).toMatchObject({ text: "Oct 1", menu: true });
        expect(title.absences).toMatchObject({ text: "Absences", menu: true });
        expect(title.status).toMatchObject({ text: "Status", menu: false });
    });

    it("says what each + column adds", () => {
        const { title } = headings();
        expect(title["add:+prelim:labs"].label).toBe("Add Lab 3");
        expect(title["add-session"].label).toBe("Add today, Nov 11");
    });

    it("marks a new task's name and items, and has no menu for it yet", () => {
        let { edits } = addNewTask(EMPTY_EDITS, "prelim", "labs");
        edits = editTask(edits, "new-1", "title", "Lab 3");
        const { title, items } = headings(edits, {
            errors: { ...NO_ERRORS, tasks: { "new-1": { maxScore: "Enter a number." } } },
        });
        expect(title["task:new-1"]).toMatchObject({ text: "Lab 3", unsaved: true, menu: false });
        expect(items["task:new-1"]).toMatchObject({ error: "Enter a number.", unsaved: true });
    });

    it("has no menu on a finalized class's date, and keeps the task's", () => {
        const { title } = headings(EMPTY_EDITS, { readOnly: true });
        expect(title["session:5"].menu).toBe(false);
        expect(title["task:1"].menu).toBe(true);
    });
});

describe("getOwnChanges", () => {
    it("gives each student's own typed and refused cells, so only theirs changes", () => {
        const before = getOwnChanges({ "10:1": "45", "11:1": "20" }, { "11:5": "a" });
        const after = getOwnChanges({ "10:1": "45", "11:1": "21" }, { "11:5": "a" });
        expect(after[10]).toBe(before[10]);
        expect(after[11]).not.toBe(before[11]);
        expect(after[12]).toBeUndefined();
    });

    it("tells a cell moved between two maps apart", () => {
        expect(getOwnChanges({ "10:1": "a" }, {})[10]).not.toBe(
            getOwnChanges({}, { "10:1": "a" })[10],
        );
    });
});

describe("createKeep", () => {
    it("makes a value again only when what it's made from changes", () => {
        const keep = createKeep();
        let made = 0;
        const get = (key, from) => keep(key, from, () => ({ made: (made += 1) }));
        const first = get("a", [1, "x"]);
        expect(get("a", [1, "x"])).toBe(first);
        expect(get("b", [1, "x"])).not.toBe(first);
        expect(get("a", [2, "x"])).not.toBe(first);
        expect(made).toBe(3);
    });
});
