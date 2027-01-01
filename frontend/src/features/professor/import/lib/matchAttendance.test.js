// The dates and marks of a class record file beside the class's
// (spec/roles/professor.md §12, "Import attendance").
import { describe, expect, it } from "vitest";
import { buildImport } from "@/features/professor/import/lib/buildImport";
import { matchFile } from "@/features/professor/import/lib/matchFile";
import { readRecords } from "@/features/professor/import/lib/readRecords";
import { getStudentAttendance } from "@/features/professor/lib/recordAttendance";
import { EMPTY_EDITS } from "@/features/professor/lib/record";
import { buildRuleMath, createTree } from "@/lib/rules";
import { readWorkbook } from "@/lib/spreadsheet/readWorkbook";
import { STUDENTS as COLLEGE_STUDENTS } from "@/test/classRecordFiles";
import { makeImportClass, saveImport } from "@/test/importClass";
import { addAttendance, makeTermSheet } from "@/test/importFiles";
import { readTestFile } from "@/test/readTestFile";
import { makeWorkbook } from "@/test/workbook";

const RULE = buildRuleMath(
    createTree([
        { name: "Quizzes", weight: 40 },
        { name: "Exam", weight: 60 },
    ]),
);
const STUDENTS = ["Santos, Ana", "Cruz, Ben", "Reyes, Carla", "Diaz, Dino", "Lim, Ella"];
const [ANA, BEN, CARLA, DINO, ELLA] = [901, 902, 903, 904, 905];
const SETTINGS = { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 };
const GROUPS = [
    [
        "Quizzes",
        [
            ["Quiz 1", 10],
            ["Quiz 2", 20],
        ],
    ],
    ["Exam", [["Exam", 50]]],
];

// A term's sheet with a column for each date. marks: a row for each student.
const makeSheet = (name, headings, marks, students = STUDENTS) =>
    addAttendance(
        makeTermSheet(
            name,
            GROUPS,
            students.map((student, index) => [student, [index + 1, index + 5, index + 20]]),
        ),
        headings,
        marks,
    );
const inColumn = (...marks) => marks.map((mark) => [mark]);
const makeClass = (values) =>
    makeImportClass({ rule: RULE, students: STUDENTS, attendance: SETTINGS, ...values });
const match = (sheets, classData = makeClass(), answers = {}, more = {}) =>
    matchFile(readRecords(makeWorkbook([sheets].flat())), classData, {
        terms: {},
        added: [],
        answers,
        ...more,
    });
// { student: "new absent" } for the marks of one date.
const marksOf = ({ attendance }, heldOn) => {
    const date = attendance.dates.find((each) => each.heldOn === heldOn);
    return Object.fromEntries(
        attendance.marks
            .filter(({ dateId }) => dateId === date?.id)
            .map(({ entryId, state, status }) => [entryId, `${state} ${status}`]),
    );
};
const datesOf = ({ attendance }) =>
    attendance.dates.map(({ term, text, heldOn, state }) => [term, heldOn ?? text, state]);
const waiting = ({ conflicts }) =>
    conflicts.filter(({ answer }) => !answer).map(({ type, title }) => `${type} ${title}`);
const session = (id, term, heldOn, marks = {}) => ({ id, term, heldOn, marks });

describe("the marks", () => {
    it("reads 1, 0.5 and 0 as the sheets use them, and P, L and A", () => {
        const found = match(
            makeSheet(
                "Prelim",
                ["2026-08-17", "2026-08-19"],
                [
                    [1, "P"],
                    [0.5, "L"],
                    [0, "a"],
                    ["0.5", "Absent"],
                    [0, " late "],
                ],
            ),
        );
        expect(waiting(found)).toEqual([]);
        expect(datesOf(found)).toEqual([
            ["prelim", "2026-08-17", "new"],
            ["prelim", "2026-08-19", "new"],
        ]);
        expect(marksOf(found, "2026-08-17")).toEqual({
            [ANA]: "new absent",
            [BEN]: "new late",
            [CARLA]: "new present",
            [DINO]: "new late",
            [ELLA]: "new present",
        });
        expect(marksOf(found, "2026-08-19")).toEqual({
            [ANA]: "new present",
            [BEN]: "new late",
            [CARLA]: "new absent",
            [DINO]: "new absent",
            [ELLA]: "new late",
        });
    });

    it("reads the class's own counts, and the sheets' ones it doesn't use", () => {
        const settings = { ...SETTINGS, lateWeight: 0.25, absentWeight: 2 };
        const found = match(
            makeSheet("Prelim", ["2026-08-17"], inColumn(2, 0.25, 1, 0.5, 0)),
            makeClass({ attendance: settings }),
        );
        expect(waiting(found)).toEqual([]);
        expect(Object.values(marksOf(found, "2026-08-17"))).toEqual([
            "new absent",
            "new late",
            "new absent",
            "new late",
            "new present",
        ]);
    });

    it("asks about a count the class has for both, and never about 0", () => {
        const attendance = { ...SETTINGS, lateWeight: 2, absentWeight: 2 };
        const sheet = makeSheet("Prelim", ["2026-08-17"], inColumn(2, 0));
        expect(waiting(match(sheet, makeClass({ attendance })))).toEqual(["value 2"]);
        const free = makeClass({ attendance: { ...SETTINGS, lateWeight: 0 } });
        const found = match(makeSheet("Prelim", ["2026-08-17"], inColumn(0)), free);
        expect(waiting(found)).toEqual([]);
        expect(marksOf(found, "2026-08-17")[ANA]).toBe("new present");
    });

    it("takes an empty cell as Present where anyone has a mark, and skips a date with none", () => {
        const found = match(
            makeSheet("Prelim", ["2026-08-17", "2026-08-19"], [[null], [1], [null], [], [0.5]]),
        );
        expect(datesOf(found).filter(([, , state]) => state === "new")).toEqual([
            ["prelim", "2026-08-17", "new"],
        ]);
        expect(marksOf(found, "2026-08-17")).toEqual({
            [ANA]: "new present",
            [BEN]: "new absent",
            [CARLA]: "new present",
            [DINO]: "new present",
            [ELLA]: "new late",
        });
        expect(buildImport(found).edits.newSessions).toHaveLength(1);
    });

    it("counts the marks of students who haven't joined as a session that was held", () => {
        const found = match(
            makeSheet("Prelim", ["2026-08-17"], inColumn(null, 1), ["Santos, Ana", "Yap, Yani"]),
        );
        expect(marksOf(found, "2026-08-17")).toEqual({ [ANA]: "new present" });
        // A row whose name is missing was marked too.
        const nameless = match(
            makeSheet("Prelim", ["2026-08-17"], inColumn(null, 1, null), [
                "Santos, Ana",
                null,
                "Cruz, Ben",
            ]),
        );
        expect(marksOf(nameless, "2026-08-17")).toEqual({
            [ANA]: "new present",
            [BEN]: "new present",
        });
    });

    it("asks once what a value means, for the whole file", () => {
        const sheets = [
            makeSheet("Prelim", ["2026-08-17"], inColumn(2, 0, 2, 0, 1)),
            makeSheet("Midterm", ["2026-10-12"], inColumn(0, 2, 0, "x", 0)),
        ];
        const found = match(sheets);
        expect(waiting(found)).toEqual(["value 2", "value x"]);
        expect(found.conflicts.map(({ count }) => count)).toEqual([3, 1]);
        expect(marksOf(found, "2026-08-17")[ANA]).toBe("unclear null");

        const answers = {
            "value:2": { action: "pick", value: "late" },
            "value:X": { action: "leave" },
        };
        const resolved = match(sheets, makeClass(), answers);
        expect(waiting(resolved)).toEqual([]);
        expect(marksOf(resolved, "2026-08-17")[ANA]).toBe("new late");
        expect(marksOf(resolved, "2026-10-12")).toEqual({
            [ANA]: "new present",
            [BEN]: "new late",
            [CARLA]: "new present",
            [DINO]: "left null",
            [ELLA]: "new present",
        });
    });

    it("asks what 1 means when the sheets and the class read it differently", () => {
        const classData = makeClass({
            attendance: { ...SETTINGS, lateWeight: 1, absentWeight: 2 },
            sessions: [session(7, "prelim", "2026-08-17", { [ANA]: "late", [BEN]: "present" })],
        });
        const sheetOf = (...marks) => makeSheet("Prelim", ["2026-08-17"], inColumn(...marks));
        // Ana's 1 is what the class shows for her saved Late.
        expect(waiting(match(sheetOf(1, 0), classData))).toEqual([]);
        const found = match(sheetOf(1, 0, 1), classData);
        expect(waiting(found)).toEqual(["value 1"]);
        expect(found.conflicts[0].count).toBe(1);
        const resolved = match(sheetOf(1, 0, 1), classData, {
            "value:1": { action: "pick", value: "absent" },
        });
        expect(marksOf(resolved, "2026-08-17")[CARLA]).toBe("new absent");
        expect(waiting(resolved)).toEqual(["mark Santos, Ana"]);
    });

    it("keeps a saved Late when the class counts a late as an absence", () => {
        const classData = makeClass({
            attendance: { ...SETTINGS, lateWeight: 1 },
            sessions: [session(7, "prelim", "2026-08-17", { [ANA]: "late", [BEN]: "absent" })],
        });
        const found = match(makeSheet("Prelim", ["2026-08-17"], inColumn(1, 1, 1)), classData);
        expect(waiting(found)).toEqual([]);
        expect(marksOf(found, "2026-08-17")).toEqual({
            [ANA]: "same late",
            [BEN]: "same absent",
            [CARLA]: "new absent",
        });
    });

    it("has no session when every value on its date is left out", () => {
        const found = match(makeSheet("Prelim", ["2026-08-17"], inColumn("?", null)), makeClass(), {
            "value:?": { action: "leave" },
        });
        expect(buildImport(found).edits.newSessions).toEqual([]);
        expect(buildImport(found).edits.marks).toEqual({});
    });
});

it("gives every student the absences of the college file, in each of its terms", async () => {
    const records = readRecords(await readWorkbook(readTestFile("college.xlsx")));
    const empty = makeClass({ students: COLLEGE_STUDENTS });
    const found = matchFile(records, empty);
    expect(waiting(found).filter((each) => !each.startsWith("group"))).toEqual([]);
    const saved = saveImport(empty, buildImport(found).edits);
    expect(saved.sessions).toHaveLength(6);
    for (const { sheet, parts } of records.filter((record) => record.parts.length)) {
        const [{ dates, students }] = parts;
        const ofTerm = saved.sessions
            .filter(({ term }) => term === sheet.name.toLowerCase())
            .map(({ id }) => ({ ref: id }));
        for (const [index, { row }] of students.entries()) {
            const inFile = dates.reduce(
                (sum, { column }) => sum + sheet.cells.get(`${row}:${column}`).value,
                0,
            );
            const { absences, unmarked } = getStudentAttendance(
                saved.roster[index].id,
                ofTerm,
                EMPTY_EDITS,
                saved.savedMarks,
                SETTINGS,
            );
            expect({ row, absences, unmarked }).toEqual({ row, absences: inFile, unmarked: 0 });
        }
        expect(students.length).toBe(8);
    }
});

describe("the dates", () => {
    it('skips a column headed "Date", with marks or without', () => {
        const found = match(
            makeSheet("Prelim", ["Date", "Date", "2026-08-17"], [[1, null, 1], [], [], [], []]),
        );
        expect(datesOf(found).map(([, , state]) => state)).toEqual(["undated", "blank", "new"]);
        expect(waiting(found)).toEqual([]);
        expect(buildImport(found).edits.newSessions.map(({ heldOn }) => heldOn)).toEqual([
            "2026-08-17",
        ]);
    });

    it('asks which day "12/2" typed as text is', () => {
        const sheet = makeSheet("Prelim", ["12/2", "2026-08-17"], inColumn(1, 0, 0.5, 0, 0));
        const found = match(sheet);
        expect(waiting(found)).toEqual(["date 12/2"]);
        const [{ id }] = found.conflicts;
        const answer = (given) => match(sheet, makeClass(), { [id]: given });
        const typed = answer({ action: "type", value: "2026-12-02" });
        expect(waiting(typed)).toEqual([]);
        expect(marksOf(typed, "2026-12-02")[ANA]).toBe("new absent");
        const left = answer({ action: "leave" });
        expect(waiting(left)).toEqual([]);
        expect(left.attendance.marks).toEqual([]);
        // Not a day, or one that is taken, is no answer.
        expect(waiting(answer({ action: "type", value: "" }))).toEqual(["date 12/2"]);
    });

    it("asks for no day that is already used", () => {
        const sheet = makeSheet("Midterm", ["12/2", "2026-10-12"], [[1, 1], [], [], [], []]);
        const classData = makeClass({
            sessions: [session(7, "prelim", "2026-08-17"), session(8, "midterm", "2026-10-14")],
        });
        const [{ id, taken }] = match(sheet, classData).conflicts;
        expect(taken).toEqual({
            "2026-08-17": "Aug 17 is already in Prelim.",
            "2026-10-12": "Another column in this sheet is for Oct 12.",
        });
        const answer = (value) =>
            waiting(match(sheet, classData, { [id]: { action: "type", value } }));
        expect(answer("2026-08-17")).toEqual(["date 12/2"]);
        expect(answer("2026-10-12")).toEqual(["date 12/2"]);
        expect(answer("2026-10-14")).toEqual([]);
    });

    it("adds to a session the class has in the same term", () => {
        const classData = makeClass({ sessions: [session(7, "prelim", "2026-08-17")] });
        const found = match(makeSheet("Prelim", ["2026-08-17"], inColumn(1)), classData);
        expect(datesOf(found)).toEqual([["prelim", "2026-08-17", "existing"]]);
        const { edits } = buildImport(found);
        expect(edits.newSessions).toEqual([]);
        expect(edits.marks).toEqual({
            [`${ANA}:7`]: "A",
            [`${BEN}:7`]: "P",
            [`${CARLA}:7`]: "P",
            [`${DINO}:7`]: "P",
            [`${ELLA}:7`]: "P",
        });
    });

    it("leaves out a date that is in another term, of the class or of the file", () => {
        const classData = makeClass({ sessions: [session(7, "prelim", "2026-08-17")] });
        const found = match(
            [
                makeSheet("Prelim", ["2026-08-19"], inColumn(1)),
                makeSheet("Midterm", ["2026-08-17", "2026-08-19", "2026-10-12"], [[1, 1, 1]]),
            ],
            classData,
        );
        expect(datesOf(found)).toEqual([
            ["prelim", "2026-08-19", "new"],
            ["midterm", "2026-08-17", "taken"],
            ["midterm", "2026-08-19", "taken"],
            ["midterm", "2026-10-12", "new"],
        ]);
        expect(found.attendance.dates.map(({ where }) => where)).toEqual([
            undefined,
            "prelim",
            "prelim",
            undefined,
        ]);
        expect(
            buildImport(found).edits.newSessions.map(({ term, heldOn }) => [term, heldOn]),
        ).toEqual([
            ["prelim", "2026-08-19"],
            ["midterm", "2026-10-12"],
        ]);
    });

    it("takes the first of two columns with one date", () => {
        const found = match(
            makeSheet("Prelim", ["2026-08-17", "2026-08-17"], [[1, 0], [0, 1], [], [], []]),
        );
        expect(datesOf(found).map(([, , state]) => state)).toEqual(["new", "taken"]);
        expect(marksOf(found, "2026-08-17")[ANA]).toBe("new absent");
    });

    it("counts what is more than one save takes", () => {
        const days = Array.from({ length: 101 }, (_, at) =>
            new Date(Date.UTC(2026, 7, 1 + at)).toISOString().slice(0, 10),
        );
        const found = match(
            makeSheet(
                "Prelim",
                days,
                STUDENTS.map(() => days.map(() => 0)),
            ),
        );
        expect(buildImport(found).counts.newSessions).toBe(101);
    });
});

describe("beside what the class has", () => {
    const classData = makeClass({
        sessions: [
            session(7, "prelim", "2026-08-17", {
                [ANA]: "absent",
                [BEN]: "late",
                [CARLA]: "present",
                [DINO]: "present",
            }),
        ],
    });

    it("asks about a mark that differs, and about an empty cell where the class has one", () => {
        const sheet = makeSheet("Prelim", ["2026-08-17"], inColumn(null, 1, 0, null, null));
        const found = match(sheet, classData);
        expect(waiting(found)).toEqual(["mark Santos, Ana", "mark Cruz, Ben"]);
        expect(found.conflicts.map(({ saved, given, isEmpty }) => [saved, given, isEmpty])).toEqual(
            [
                ["absent", "present", true],
                ["late", "absent", false],
            ],
        );
        // Dino's empty cell is saved as Present, so Ella's is Present too.
        expect(marksOf(found, "2026-08-17")).toMatchObject({
            [CARLA]: "same present",
            [DINO]: "same present",
            [ELLA]: "new present",
        });
        expect(buildImport(found).edits.marks).toEqual({ [`${ELLA}:7`]: "P" });

        const [first, second] = found.conflicts;
        const resolved = match(sheet, classData, {
            [first.id]: { action: "use" },
            [second.id]: { action: "keep" },
        });
        expect(waiting(resolved)).toEqual([]);
        expect(buildImport(resolved).edits.marks).toEqual({
            [`${ANA}:7`]: "P",
            [`${ELLA}:7`]: "P",
        });
    });

    it("leaves a student unmarked whose cell is as empty as in a downloaded file", () => {
        const found = match(
            makeSheet("Prelim", ["2026-08-17"], inColumn(1, 0.5, 0, 0, null)),
            classData,
        );
        expect(ELLA in marksOf(found, "2026-08-17")).toBe(false);
        expect(buildImport(found).edits.marks).toEqual({});
    });

    it("asks about an empty cell where only absences were marked in the class", () => {
        const onlyAbsent = makeClass({
            sessions: [session(7, "prelim", "2026-08-17", { [ANA]: "absent", [BEN]: "absent" })],
        });
        const found = match(makeSheet("Prelim", ["2026-08-17"], inColumn(null, 1)), onlyAbsent);
        expect(waiting(found)).toEqual(["mark Santos, Ana"]);
        expect(Object.keys(marksOf(found, "2026-08-17"))).toEqual([String(ANA), String(BEN)]);
    });

    it("has nothing to import the second time", () => {
        const sheets = [
            makeSheet("Prelim", ["2026-08-17", "2026-08-19"], [[1, null], [0.5, 1], [], [0], []]),
            makeSheet("Midterm", ["2026-10-12"], inColumn("A", "L", "P")),
        ];
        const empty = makeClass();
        const first = buildImport(match(sheets, empty));
        expect(first.counts).toMatchObject({ newSessions: 3, marks: 15 });
        expect(first.terms).toEqual(["prelim", "midterm"]);
        const saved = saveImport(empty, first.edits);
        const second = match(sheets, saved);
        expect(waiting(second)).toEqual([]);
        expect(buildImport(second).counts).toEqual({
            scores: 0,
            newTasks: 0,
            changedTasks: 0,
            newSessions: 0,
            marks: 0,
        });
    });
});

describe("when it can't go in", () => {
    const sheet = makeSheet("Prelim", ["2026-08-17"], inColumn(1, 2));

    it("only says so when the class doesn't take attendance", () => {
        const found = match(sheet, makeClass({ attendance: null }));
        expect(found.attendance).toEqual({ isOff: true, dates: [], marks: [] });
        expect(waiting(found)).toEqual([]);
        const empty = makeSheet("Prelim", ["2026-08-17", "Date"], []);
        expect(match(empty, makeClass({ attendance: null })).attendance.isOff).toBe(false);
    });

    it("leaves a finalized term alone", () => {
        const found = match(sheet, makeClass({ closedTerms: ["prelim"] }));
        expect(found.attendance).toEqual({ isOff: false, dates: [], marks: [] });
        expect(waiting(found)).toEqual([]);
    });

    it("waits for a student who isn't clear yet, also one with marks and no scores", () => {
        const names = ["Santos, Ana", "Cruz, Benn"];
        const only = addAttendance(
            makeTermSheet("Prelim", GROUPS, [
                [names[0], [1, 2, 3]],
                [names[1], [null, null, null]],
                ["Reyes, Carla", [4, 5, 6]],
            ]),
            ["2026-08-17"],
            inColumn(0, 1, 0),
        );
        const found = match(only);
        expect(waiting(found)).toEqual(["student Cruz, Benn"]);
        expect(BEN in marksOf(found, "2026-08-17")).toBe(false);
        const [{ id }] = found.conflicts;
        const resolved = match(only, makeClass(), { [id]: { action: "pick", value: BEN } });
        expect(marksOf(resolved, "2026-08-17")[BEN]).toBe("new absent");
        // With attendance off, that row has nothing to ask about.
        expect(waiting(match(only, makeClass({ attendance: null })))).toEqual([]);
    });
});
