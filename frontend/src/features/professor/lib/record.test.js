// The class record's logic (spec/roles/professor.md §5, §9, §11, T-JM-86): the
// sheet's columns, the edits, the computed columns checked against the
// undergraduate sheet's formulas, the browser's checks, the save's payload and
// the footer rows.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
    EMPTY_EDITS,
    MAX_MESSAGE,
    addNewTask,
    buildRecordEntry,
    cellKey,
    countChanges,
    countChangesByTerm,
    countErrorsByTerm,
    deleteTask,
    dropTaskEdits,
    dropTermEdits,
    dropTermErrors,
    dropTermHistory,
    editScore,
    editTask,
    formatSheetNumber,
    getCellText,
    getComputedValues,
    getDataColumns,
    getOpeningTerm,
    getOutcomeFooters,
    getRecordErrors,
    getRecordPayload,
    getRecordTasks,
    getSavedCells,
    getSheetColumns,
    getSummaryRow,
    mapRecordErrors,
    formatCopy,
    parsePaste,
    placeholderRef,
    restoreTask,
} from "./record.js";
import { getPassSummary } from "@/lib/passSummary";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const COLLEGE = read("../../../../../backend/database/seeders/data/level-templates.json")[0];
const ROSTER = read("../../../../../backend/database/seeders/data/demo-roster.json");

// The demo class's Prelim tasks, as GET /api/classes/{id} lists them.
const TASKS = ROSTER.tasks.map((task, index) => ({
    id: index + 1,
    term: "prelim",
    criterionKey: task.criterionKey,
    sequenceNumber: index + 1,
    title: task.title,
    maxScore: task.maxScore,
    updatedAt: `2026-12-0${(index % 9) + 1}T00:00:00.000000Z`,
}));

// A roster entry with the file's scores, as GET /api/classes/{id}/students gives it.
function rosterEntry(id, student) {
    const prelim = {};
    TASKS.forEach((task, index) => {
        (prelim[task.criterionKey] ??= []).push({
            id: task.id,
            maxScore: task.maxScore,
            officialScore: student.scores[index],
            scoreUpdatedAt: student.scores[index] === null ? null : "2026-12-01T00:00:00.000000Z",
        });
    });
    return { id, name: student.name, grades: { prelim, midterm: {}, finals: {} } };
}

const ROSTER_ENTRIES = ROSTER.students.map((student, index) => rosterEntry(index + 101, student));
const JUAN = ROSTER_ENTRIES[0];
const SAVED = getSavedCells(ROSTER_ENTRIES);

describe("the saved data", () => {
    it("reads each cell's saved score and updatedAt", () => {
        expect(SAVED[cellKey(101, 1)]).toEqual({
            saved: 5,
            updatedAt: "2026-12-01T00:00:00.000000Z",
        });
        expect(SAVED[cellKey(101, 16)]).toEqual({ saved: null, updatedAt: null });
        expect(getCellText(EMPTY_EDITS, SAVED, cellKey(101, 1))).toBe("5");
        expect(getCellText(EMPTY_EDITS, SAVED, cellKey(101, 16))).toBe("");
    });
});

describe("the sheet it opens on", () => {
    const terms = [{ key: "prelim" }, { key: "midterm" }, { key: "finals" }];
    const task = (term) => ({ ...TASKS[0], term });

    it("opens on the latest term that has tasks", () => {
        expect(getOpeningTerm(terms, [task("prelim"), task("midterm")])).toBe("midterm");
        expect(getOpeningTerm(terms, [task("finals"), task("prelim")])).toBe("finals");
    });

    it("opens on the first term when no term has tasks, or only a term the class doesn't use", () => {
        expect(getOpeningTerm(terms, [])).toBe("prelim");
        expect(getOpeningTerm(terms.slice(0, 2), [task("finals")])).toBe("prelim");
    });
});

describe("a term's sheet", () => {
    const columns = getSheetColumns(COLLEGE, getRecordTasks(TASKS, EMPTY_EDITS), "prelim");

    it("groups the tasks as the rule nests its criteria, with an empty column after each leaf's tasks", () => {
        expect(columns.depth).toBe(3);
        expect(
            columns.groupRows[0].map(({ name, colSpan, rowSpan }) => [name, colSpan, rowSpan]),
        ).toEqual([
            ["Course outcomes", 21, 1],
            ["Exam", 2, 3],
        ]);
        expect(columns.groupRows[1].map(({ name, colSpan }) => [name, colSpan])).toEqual([
            ["CO1", 7],
            ["CO2", 7],
            ["CO3", 7],
        ]);
        expect(columns.groupRows[2].map(({ name, colSpan }) => [name, colSpan])).toEqual([
            ["TLA", 4],
            ["AT", 3],
            ["TLA", 4],
            ["AT", 3],
            ["TLA", 4],
            ["AT", 3],
        ]);
        // Each starts where the one before it ends.
        expect(columns.groupRows.map((groups) => groups.map(({ start }) => start))).toEqual([
            [0, 21],
            [0, 7, 14],
            [0, 4, 7, 11, 14, 18],
        ]);
        expect(columns.raw.map((column) => column.recordTask?.title ?? "+").join(" ")).toBe(
            "TLA.1 TLA.2 TLA.3 + AT.1 AT.2 + TLA.4 TLA.5 TLA.6 + AT.3 AT.4 + TLA.7 TLA.8 TLA.9 + AT.5 AT.6 + Prelim Exam +",
        );
        expect(columns.raw[3]).toMatchObject({
            ref: placeholderRef("prelim", "co1-tla"),
            placeholder: true,
        });
    });

    it("computes each task's percentage, then each criterion after its children, then the term grade", () => {
        const labels = columns.computed.map((column) => column.label ?? column.kind);
        expect(labels.slice(0, 2)).toEqual(["TLA.1 %", "TLA.2 %"]);
        expect(labels.slice(16)).toEqual([
            "CO1 TLA",
            "CO1 AT",
            "CO1",
            "CO2 TLA",
            "CO2 AT",
            "CO2",
            "CO3 TLA",
            "CO3 AT",
            "CO3",
            "Course outcomes",
            "Exam",
            "term",
        ]);
    });

    it("adds the grade-scale value and descriptor columns when the rule has them", () => {
        const rule = {
            ...COLLEGE,
            settings: {
                ...COLLEGE.settings,
                gradeScale: [{ min: 0, value: "2.0" }],
                descriptors: [{ min: 0, label: "No Credit" }],
            },
        };
        const kinds = getSheetColumns(rule, [], "midterm").computed.map((column) => column.kind);
        expect(kinds).toEqual([...Array(11).fill("criterion"), "term", "scale", "descriptor"]);
    });
});

describe("collapsing (T-JM-88)", () => {
    it("shows a collapsed criterion as one narrow column, and keeps its tasks' computed columns", () => {
        const tasks = getRecordTasks(TASKS, EMPTY_EDITS);
        const columns = getSheetColumns(COLLEGE, tasks, "prelim", new Set(["co1", "computed"]));
        expect(columns.raw[0]).toMatchObject({ ref: "~co1", foldedId: "co1", folded: true });
        expect(columns.raw[1].recordTask.title).toBe("TLA.4");
        expect(columns.groupRows[0][0]).toMatchObject({ name: "Course outcomes", colSpan: 15 });
        expect(columns.groupRows[1][0]).toMatchObject({
            name: "CO1",
            colSpan: 1,
            rowSpan: 2,
            collapsed: true,
        });
        expect(columns.groupRows[2].map((cell) => cell.name)).toEqual(["TLA", "AT", "TLA", "AT"]);
        expect(columns.groupRows[2].map((cell) => cell.start)).toEqual([1, 5, 8, 12]);
        expect(columns.computed[0].label).toBe("TLA.1 %");
        expect(columns.computedCollapsed).toBe(true);
    });
});

describe("the computed columns, against the undergraduate sheet", () => {
    const recordTasks = getRecordTasks(TASKS, EMPTY_EDITS);
    const { computed } = getSheetColumns(COLLEGE, recordTasks, "prelim");
    const valueOf = (entry, label) => {
        const values = getComputedValues(entry, COLLEGE, "prelim", computed);
        return values[computed.findIndex((column) => (column.label ?? column.kind) === label)];
    };
    const juan = buildRecordEntry(JUAN, recordTasks, EMPTY_EDITS, SAVED);

    it("works out Juan Dela Cruz's row as the sheet's formulas do", () => {
        // Each task: score / items × 60 + 40. TLA.1 5/10 → 70; the empty exam counts 0 → 40.
        expect(valueOf(juan, "TLA.1 %")).toBe(70);
        expect(valueOf(juan, "Prelim Exam %")).toBe(40);
        // CO1: TLA (70, 64, 76) → 70; AT (76, 70) → 73; 70 × 30% + 73 × 70% = 72.1.
        expect(valueOf(juan, "CO1 TLA")).toBeCloseTo(70, 9);
        expect(valueOf(juan, "CO1 AT")).toBeCloseTo(73, 9);
        expect(valueOf(juan, "CO1")).toBeCloseTo(72.1, 3);
        // CO2: 76 and 70 → 71.8; CO3: 76 and 73 → 73.9; their mean, 72.6, is 70% of the grade.
        expect(valueOf(juan, "CO2")).toBeCloseTo(71.8, 3);
        expect(valueOf(juan, "CO3")).toBeCloseTo(73.9, 3);
        expect(valueOf(juan, "Course outcomes")).toBeCloseTo(72.6, 3);
        // 72.6 × 70% + 40 × 30% = 62.82.
        expect(valueOf(juan, "term")).toBeCloseTo(62.82, 3);
    });

    it("counts what was typed at once, and a score that isn't valid as none", () => {
        let edits = editScore(EMPTY_EDITS, cellKey(101, 16), "50");
        expect(valueOf(buildRecordEntry(JUAN, recordTasks, edits, SAVED), "term")).toBeCloseTo(
            72.6 * 0.7 + 30,
            3,
        );
        edits = editScore(EMPTY_EDITS, cellKey(101, 16), "51");
        expect(valueOf(buildRecordEntry(JUAN, recordTasks, edits, SAVED), "Prelim Exam %")).toBe(
            40,
        );
    });

    it("shows 1 decimal without a trailing zero, words as they are, and a dash for none", () => {
        expect(formatSheetNumber(62.8201)).toBe("62.8");
        expect(formatSheetNumber(70)).toBe("70");
        expect(formatSheetNumber("Passed")).toBe("Passed");
        expect(formatSheetNumber(null)).toBe("—");
    });
});

describe("editing", () => {
    it("makes a new task where a title is typed into a leaf's empty column, numbered by key", () => {
        const { edits, key } = addNewTask(EMPTY_EDITS, "prelim", "co1-tla");
        const typed = editTask(edits, key, "title", "TLA.4");
        expect(key).toBe("new-1");
        expect(typed.newTasks).toEqual([{ key: "new-1", term: "prelim", criterionKey: "co1-tla" }]);
        expect(addNewTask(typed, "prelim", "exam").key).toBe("new-2");
        const item = getRecordTasks(TASKS, editTask(typed, key, "maxScore", "10")).at(-1);
        expect(item).toMatchObject({
            ref: "new-1",
            task: null,
            title: "TLA.4",
            maxText: "10",
            maxScore: 10,
        });
    });

    it("drops a new task again once its title, number of items and cells are all empty", () => {
        const { edits, key } = addNewTask(EMPTY_EDITS, "prelim", "exam");
        let typed = editScore(editTask(edits, key, "title", "Quiz"), cellKey(101, key), "4");
        typed = editTask(typed, key, "title", "");
        expect(typed.newTasks).toHaveLength(1);
        typed = editScore(typed, cellKey(101, key), " ");
        expect(typed.newTasks).toEqual([]);
        expect(typed.scores).toEqual({});
    });

    it("keeps the saved maximum in effect until a whole number above 0 is typed", () => {
        const typed = editTask(EMPTY_EDITS, 1, "maxScore", "1x");
        expect(getRecordTasks(TASKS, typed)[0]).toMatchObject({ maxText: "1x", maxScore: 10 });
        expect(getRecordTasks(TASKS, editTask(typed, 1, "maxScore", "8"))[0].maxScore).toBe(8);
    });

    it("forgets a deleted task's edits, or only its fields", () => {
        const edits = editScore(editTask(EMPTY_EDITS, 1, "title", "T1"), cellKey(101, 1), "9");
        expect(dropTaskEdits(edits, 1)).toMatchObject({ tasks: {}, scores: {} });
        expect(dropTaskEdits(edits, 1, { fieldsOnly: true })).toMatchObject({
            tasks: {},
            scores: { "101:1": "9" },
        });
    });

    it("reads a block copied from a spreadsheet: rows by line, cells by tab", () => {
        expect(parsePaste("7\t8\t9\r\n6\t5\t4\n")).toEqual([
            ["7", "8", "9"],
            ["6", "5", "4"],
        ]);
    });

    it("copies every cell as one cell of plain text, and pastes it back as it was", () => {
        expect(
            formatCopy([
                ["Ana Cruz", "45", ""],
                ["Ben Lim", "8.5", "-3"],
            ]),
        ).toBe("Ana Cruz\t45\t\nBen Lim\t8.5\t-3");
        // One name can't fill two cells or two rows.
        expect(formatCopy([["Ana\tCruz\r\nLim", "1"]])).toBe("Ana Cruz Lim\t1");

        const names = ["=1+1", "+cmd", "-2+3", "@SUM(A1)", '"=1+1"', "＝1+1", " =1+1", "\t=1+1"];
        for (const name of names) {
            const copied = formatCopy([[name, "7"]]);
            expect(copied.trimStart().startsWith("'")).toBe(true);
            expect(copied.split("\t")).toHaveLength(2);
            expect(parsePaste(copied)[0]).toEqual([name.trim(), "7"]);
        }
        // An apostrophe someone typed stays.
        expect(parsePaste("'Aho Tui")).toEqual([["'Aho Tui"]]);
    });
});

describe("checking and saving", () => {
    const { edits: withNew, key } = addNewTask(EMPTY_EDITS, "prelim", "exam");
    let edits = editTask(withNew, key, "title", "Quiz 1");
    edits = editTask(edits, key, "maxScore", "20");
    edits = editScore(edits, cellKey(101, key), "18");
    edits = editScore(edits, cellKey(101, 1), "6"); // was 5
    edits = editScore(edits, cellKey(102, 1), String(SAVED[cellKey(102, 1)].saved)); // unchanged
    edits = editTask(edits, 2, "title", "TLA.2 (lab)");
    const recordTasks = getRecordTasks(TASKS, edits);

    it("sends the new and changed tasks and the changed cells, with what they were loaded with", () => {
        const payload = getRecordPayload(recordTasks, edits, SAVED, "  Rechecked ");
        expect(payload.tasks).toEqual([
            {
                id: 2,
                key: null,
                term: "prelim",
                criterionKey: "co1-tla",
                title: "TLA.2 (lab)",
                description: null,
                maxScore: 10,
                updatedAt: TASKS[1].updatedAt,
            },
            {
                id: null,
                key: "new-1",
                term: "prelim",
                criterionKey: "exam",
                title: "Quiz 1",
                description: null,
                maxScore: 20,
                updatedAt: null,
            },
        ]);
        expect(payload.scores).toEqual([
            { taskId: "new-1", enrolmentId: 101, officialScore: "18", updatedAt: null },
            {
                taskId: 1,
                enrolmentId: 101,
                officialScore: "6",
                updatedAt: "2026-12-01T00:00:00.000000Z",
            },
        ]);
        expect(payload.reason).toBe("Rechecked");
        expect(countChanges(payload)).toBe(4);
        expect(getRecordPayload(getRecordTasks(TASKS, EMPTY_EDITS), EMPTY_EDITS, SAVED)).toEqual({
            tasks: [],
            deletedTasks: [],
            scores: [],
        });
    });

    it("sends a cleared cell as no score", () => {
        const cleared = editScore(EMPTY_EDITS, cellKey(101, 1), "");
        expect(
            getRecordPayload(getRecordTasks(TASKS, cleared), cleared, SAVED).scores[0]
                .officialScore,
        ).toBeNull();
    });

    it("refuses what the API would, in its words, and counts each sheet's refused cells", () => {
        let bad = editTask(edits, key, "title", " ");
        bad = editTask(bad, key, "maxScore", "0");
        bad = editTask(bad, 3, "maxScore", "4"); // TLA.3: Juan has 6
        bad = editScore(bad, cellKey(102, 2), "11");
        const found = getRecordErrors(getRecordTasks(TASKS, bad), [101, 102], bad, SAVED);
        expect(found.tasks).toEqual({
            [key]: { title: "Please enter a task name.", maxScore: MAX_MESSAGE },
        });
        expect(found.cells[cellKey(102, 2)]).toBe("Enter a score between 0 and 10.");
        expect(found.cells[cellKey(101, 3)]).toBe("Enter a score between 0 and 4.");
        expect(countErrorsByTerm(found, getRecordTasks(TASKS, bad))).toEqual({
            prelim: 2 + Object.keys(found.cells).length,
        });
    });

    it("checks a typed score instead of the saved one, for the class's students and tasks only (T-JM-200)", () => {
        const fewer = editTask(EMPTY_EDITS, 3, "maxScore", "4"); // TLA.3: Juan has 6
        const errorsOf = (edits, ids = [101]) =>
            getRecordErrors(getRecordTasks(TASKS, edits), ids, edits, SAVED).cells;
        const saved = cellKey(101, 3);
        expect(errorsOf(fewer)).toEqual({ [saved]: "Enter a score between 0 and 4." });
        expect(errorsOf(editScore(fewer, saved, "3"))).toEqual({});
        expect(errorsOf(editScore(fewer, saved, "5"))).toEqual({
            [saved]: "Enter a score between 0 and 4.",
        });

        const left = editScore(EMPTY_EDITS, cellKey(101, 3), "99");
        expect(errorsOf(left, [102])).toEqual({}); // 101 has left the class
        expect(errorsOf(editScore(EMPTY_EDITS, cellKey(101, 999), "x"))).toEqual({});
        expect(errorsOf(deleteTask(left, 3))).toEqual({});
    });

    it("puts the API's errors on their tasks and cells", () => {
        const payload = getRecordPayload(recordTasks, edits, SAVED);
        expect(
            mapRecordErrors(payload, {
                "tasks.0.maxScore": "Some scores are higher than this maximum.",
                "tasks.1.title": "Use 100 characters or fewer.",
                "scores.0.officialScore": "Enter a score between 0 and 20.",
                scores: "Save at most 500 scores at a time.",
            }),
        ).toEqual({
            tasks: {
                2: { maxScore: "Some scores are higher than this maximum." },
                "new-1": { title: "Use 100 characters or fewer." },
            },
            cells: { "101:new-1": "Enter a score between 0 and 20." },
            other: ["Save at most 500 scores at a time."],
        });
    });
});

describe("the footer rows and the Summary sheet", () => {
    const recordTasks = getRecordTasks(TASKS, EMPTY_EDITS);
    const entries = ROSTER_ENTRIES.map((entry) =>
        buildRecordEntry(entry, recordTasks, EMPTY_EDITS, SAVED),
    );
    const rule = { ...COLLEGE };
    const outcomes = ["co1", "co2", "co3"].map((criterionKey, index) => ({
        criterionKey,
        label: `CO${index + 1}`,
        passingMark: 75,
        target: 70,
    }));

    it("counts who passed the term at the rule's passing grade, and the rate", () => {
        // 10 of the demo roster's 40 are below 75 (T-JM-89).
        expect(getPassSummary(entries, rule, "prelim")).toEqual({
            passed: 30,
            failed: 10,
            rate: 75,
        });
        expect(getPassSummary(entries, rule, "midterm")).toEqual({
            passed: 0,
            failed: 0,
            rate: null,
        });
        expect(getPassSummary(entries, rule, "final")).toEqual({
            passed: 30,
            failed: 10,
            rate: 75,
        });
    });

    it("puts each outcome's attainment under its criterion", () => {
        const footers = getOutcomeFooters(entries, rule, outcomes, "prelim", [
            "prelim",
            "midterm",
            "finals",
        ]);
        expect(Object.keys(footers)).toEqual(["co1", "co2", "co3"]);
        expect(footers.co1.passed + footers.co1.below).toBe(40);
        expect(footers.co1.attained).toBe(footers.co1.rate >= 70);
    });

    it("gives each student's term grades, final grade and outcome grades for the course", () => {
        const row = getSummaryRow(entries[0], rule, "prelim-midterm-finals", outcomes);
        expect(row.terms.prelim.grade).toBeCloseTo(62.82, 3);
        expect(row.terms.prelim.descriptor).toBe("Below passing");
        expect(row.terms.midterm).toEqual({ grade: null, scale: null, descriptor: null });
        expect(row.final.grade).toBeCloseTo(62.82, 3);
        expect(row.outcomes[0]).toBeCloseTo(72.1, 3);
    });
});

it("says why a new task in a term the class no longer shows wasn't saved (T-JM-164)", () => {
    const payload = { tasks: [{ id: null, key: "new-1" }], scores: [] };
    const message = "Choose one of the class's terms.";
    expect(mapRecordErrors(payload, { "tasks.0.term": message })).toEqual({
        tasks: {},
        cells: {},
        other: [message],
    });
});

describe("task details and deleted tasks wait for Save (T-JM-96)", () => {
    it("marks a saved task deleted and restores it; removes a new one at once", () => {
        const deleted = deleteTask(EMPTY_EDITS, 2);
        expect(getRecordTasks(TASKS, deleted)[1]).toMatchObject({ ref: 2, deleted: true });
        expect(getRecordTasks(TASKS, restoreTask(deleted, 2))[1].deleted).toBe(false);

        const { edits: withNew, key } = addNewTask(EMPTY_EDITS, "prelim", "exam");
        const typed = editScore(editTask(withNew, key, "title", "Quiz 1"), cellKey(101, key), "8");
        const gone = deleteTask(typed, key);
        expect(gone.newTasks).toEqual([]);
        expect(gone.scores).toEqual({});
        expect(gone.deletedTasks).toEqual({});
    });

    it("sends a deleted task once, without its typed scores or fields, and leaves it out of the grades", () => {
        let edits = editTask(EMPTY_EDITS, 1, "title", "Renamed");
        edits = editScore(edits, cellKey(101, 1), "99"); // refused, but deleted
        edits = deleteTask(edits, 1);
        const recordTasks = getRecordTasks(TASKS, edits);
        const payload = getRecordPayload(recordTasks, edits, SAVED);
        expect(payload.deletedTasks).toEqual([{ id: 1, updatedAt: TASKS[0].updatedAt }]);
        expect(payload.tasks).toEqual([]);
        expect(payload.scores).toEqual([]);
        expect(countChanges(payload)).toBe(1);
        expect(getRecordErrors(recordTasks, [101], edits, SAVED).cells).toEqual({});

        const entry = buildRecordEntry(JUAN, recordTasks, edits, SAVED);
        expect(
            Object.values(entry.grades.prelim)
                .flat()
                .map((item) => item.id),
        ).not.toContain(1);
    });

    it("sends a changed description, and refuses one over 255 characters", () => {
        const edits = editTask(EMPTY_EDITS, 3, "description", "  Pairs  ");
        const [sent] = getRecordPayload(getRecordTasks(TASKS, edits), edits, SAVED).tasks;
        expect(sent).toMatchObject({ id: 3, description: "Pairs" });

        const long = editTask(EMPTY_EDITS, 3, "description", "a".repeat(256));
        expect(getRecordErrors(getRecordTasks(TASKS, long), [], long, SAVED).tasks[3]).toEqual({
            description: "Use 255 characters or fewer.",
        });
        expect(
            mapRecordErrors({ tasks: [sent], scores: [] }, { "tasks.0.description": "Too long." })
                .tasks,
        ).toEqual({ 3: { description: "Too long." } });
    });
});

describe("the columns a paste counts across (T-JM-96)", () => {
    it("counts one per task, not the + columns, and marks a collapsed group's tasks hidden", () => {
        const recordTasks = getRecordTasks(TASKS, EMPTY_EDITS);
        const open = getDataColumns(getSheetColumns(COLLEGE, recordTasks, "prelim").raw);
        expect(open).toHaveLength(TASKS.length);
        expect(open.every((column) => !column.hidden)).toBe(true);

        const folded = getDataColumns(
            getSheetColumns(COLLEGE, recordTasks, "prelim", new Set(["co1"])).raw,
        );
        expect(folded).toHaveLength(TASKS.length);
        expect(folded.slice(0, 5)).toEqual(
            [1, 2, 3, 4, 5].map((ref) => ({ ref, index: 0, hidden: true, group: "CO1" })),
        );
        expect(folded[5]).toMatchObject({ ref: 6, hidden: false });
    });
});

describe("unsaved changes by term (T-JM-211)", () => {
    const task = (ref, term) => ({ ref, term });
    const recordTasks = [task(1, "prelim"), task(2, "midterm"), task("new-1", "finals")];
    const recordSessions = [task(7, "prelim"), task("new-2", "midterm")];
    const payload = {
        tasks: [{ id: null, key: "new-1", term: "finals" }],
        deletedTasks: [{ id: 2 }],
        scores: [
            { taskId: 1, enrolmentId: 101 },
            { taskId: 1, enrolmentId: 102 },
            { taskId: "new-1", enrolmentId: 101 },
        ],
        sessions: [{ key: "new-2", term: "midterm" }],
        deletedSessions: [{ id: 7 }],
        marks: [
            { sessionId: "new-2", enrolmentId: 101 },
            { sessionId: 7, enrolmentId: 101 },
        ],
    };

    it("counts a cell with its task's term, a mark with its session's, and the rest with their own", () => {
        const counts = countChangesByTerm(payload, recordTasks, recordSessions);
        expect(counts).toEqual({ prelim: 4, midterm: 3, finals: 2 });
        expect(Object.values(counts).reduce((sum, n) => sum + n)).toBe(countChanges(payload));
    });

    it("counts a change whose task or session is gone too, so the total stays right", () => {
        const counts = countChangesByTerm(payload, [], []);
        expect(Object.values(counts).reduce((sum, n) => sum + n)).toBe(countChanges(payload));
    });

    it("counts a record without attendance, and nothing when nothing changed", () => {
        const scores = { tasks: [], deletedTasks: [], scores: [{ taskId: 2, enrolmentId: 101 }] };
        expect(countChangesByTerm(scores, recordTasks, [])).toEqual({ midterm: 1 });
        const nothing = { tasks: [], deletedTasks: [], scores: [] };
        expect(countChangesByTerm(nothing, recordTasks, [])).toEqual({});
    });
});

describe("discarding one term's changes (T-JM-211)", () => {
    const task = (ref, term) => ({ ref, term });
    const recordTasks = [task(1, "prelim"), task(2, "prelim"), task(3, "midterm")];
    const recordSessions = [task(7, "prelim"), task(8, "midterm")];
    const newTask = (key, term) => ({ key, term, criterionKey: "labs" });
    const newSession = (key, term) => ({ key, term, heldOn: "2026-11-03" });
    const edits = {
        tasks: { 1: { title: "A" }, 3: { title: "B" }, "new-1": { title: "C" } },
        newTasks: [newTask("new-1", "prelim"), newTask("new-2", "midterm")],
        scores: { "101:1": "1", "101:3": "2", "101:new-1": "3", "101:new-2": "4" },
        newSessions: [newSession("session-3", "prelim"), newSession("session-4", "midterm")],
        marks: {
            "101:7": "P",
            "101:8": "L",
            "101:session-3": "A",
            "101:session-4": "P",
        },
        deletedTasks: { 2: true, 3: true },
        deletedSessions: { 7: true, 8: true },
        nextKey: 9,
    };

    it("leaves only the other terms' tasks, scores, sessions and marks, and the next key", () => {
        expect(dropTermEdits(edits, "prelim", recordTasks, recordSessions)).toEqual({
            tasks: { 3: { title: "B" } },
            newTasks: [newTask("new-2", "midterm")],
            scores: { "101:3": "2", "101:new-2": "4" },
            newSessions: [newSession("session-4", "midterm")],
            marks: { "101:8": "L", "101:session-4": "P" },
            deletedTasks: { 3: true },
            deletedSessions: { 8: true },
            nextKey: 9,
        });
    });

    it("finds a step's own new tasks and sessions, which the record may no longer have", () => {
        const step = {
            ...EMPTY_EDITS,
            newTasks: [newTask("new-5", "prelim")],
            scores: { "101:new-5": "1", "101:3": "2" },
            newSessions: [newSession("session-6", "prelim")],
            marks: { "101:session-6": "P" },
        };
        const left = dropTermEdits(step, "prelim", recordTasks, recordSessions);
        expect(left).toEqual({ ...EMPTY_EDITS, scores: { "101:3": "2" } });
    });

    const scores = (values, nextKey = 1) => ({ ...EMPTY_EDITS, scores: values, nextKey });

    it("drops the term from every step, then the steps that no longer change anything", () => {
        const past = [
            EMPTY_EDITS,
            scores({ "101:1": "1" }),
            scores({ "101:1": "1", "101:3": "5" }),
            // Only the next key differs from the step before once Prelim is gone.
            scores({ "101:1": "1", "101:3": "5", "101:2": "7" }, 2),
        ];
        const now = scores({ "101:1": "2", "101:3": "5", "101:2": "7" }, 2);
        const future = [
            scores({ "101:1": "3", "101:3": "5" }, 2),
            scores({ "101:1": "3", "101:3": "6" }, 2),
            scores({ "101:1": "4", "101:3": "6" }, 2),
        ];
        const left = dropTermHistory(
            { past, edits: now, future },
            "prelim",
            recordTasks,
            recordSessions,
        );
        expect(left.edits.scores).toEqual({ "101:3": "5" });
        expect(left.past.map((step) => step.scores)).toEqual([{}]);
        expect(left.future.map((step) => step.scores)).toEqual([{ "101:3": "6" }]);
    });

    it("leaves nothing to undo when every step was the term's", () => {
        const left = dropTermHistory(
            { past: [EMPTY_EDITS], edits: scores({ "101:1": "1" }), future: [] },
            "prelim",
            recordTasks,
            recordSessions,
        );
        expect(left.past).toEqual([]);
        expect(left.future).toEqual([]);
    });

    it("drops the term's refused cells, tasks, sessions and marks too", () => {
        const errors = {
            tasks: { 1: { title: "x" }, 3: { title: "y" } },
            cells: { "101:2": "x", "101:3": "y" },
            sessions: { 7: "x", 8: "y" },
            marks: { "101:7": "x", "101:8": "y" },
        };
        expect(dropTermErrors(errors, "prelim", recordTasks, recordSessions)).toEqual({
            tasks: { 3: { title: "y" } },
            cells: { "101:3": "y" },
            sessions: { 8: "y" },
            marks: { "101:8": "y" },
        });
    });
});
