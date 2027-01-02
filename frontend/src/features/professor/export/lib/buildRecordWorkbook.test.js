import { describe, expect, it } from "vitest";
import { getRuleLeaves } from "@/lib/rules";
import { cellKey } from "@/lib/spreadsheet/cells";
import { makeExportClass, makeExportRule } from "@/test/exportClass";
import { recalculate } from "@/test/recalculate";
import { buildRecordWorkbook, getFileName } from "./buildRecordWorkbook";
import { getAttainedFormula } from "./gradeFormulas";

const TABLE = [
    { min: 0, grade: 60 },
    { min: 40, grade: 70 },
    { min: 60, grade: 75 },
    { min: 80.5, grade: 90 },
];
const SCALE = [
    { min: 0, value: "5.00" },
    { min: 75, value: "3.00" },
    { min: 90, value: "1.25" },
];
const DESCRIPTORS = [
    { min: 0, label: "Did Not Meet Expectations" },
    { min: 75, label: 'Fairly "Satisfactory"' },
    { min: 90, label: "Outstanding" },
];
const ATTENDANCE = { absentWeight: 1, lateWeight: 0.25, consultAfter: 1, dropAfter: 2 };
const SETTINGS = {
    "no conversion": {},
    "a linear base": { conversion: "linear", conversionBase: 40 },
    "a conversion table": { conversion: "table", conversionTable: TABLE },
    "component totals": { componentTotals: true },
    "component totals, with a base and empty as 0": {
        componentTotals: true,
        emptyTasks: "zero",
        conversion: "linear",
        conversionBase: 50,
    },
    "empty tasks as 0": { emptyTasks: "zero" },
    "whole numbers": { rounding: "whole" },
    "a table, then whole numbers": {
        conversion: "table",
        conversionTable: TABLE.map(({ min, grade }) => ({ min, grade: grade + 0.5 })),
        rounding: "whole",
    },
    "a grade scale": { gradeScale: SCALE },
    "descriptors and another passing grade": { descriptors: DESCRIPTORS, passingGrade: 60.5 },
    everything: {
        conversion: "linear",
        conversionBase: 40,
        componentTotals: true,
        emptyTasks: "zero",
        rounding: "whole",
        gradeScale: SCALE,
        descriptors: DESCRIPTORS,
    },
};

// Each of a class's outcomes is a criterion, a parent or a deepest one.
const getOutcomes = (rule) => [
    { label: "CO1", criterionKey: rule.criteria[0].id, passingMark: 50, target: 60 },
    { label: 'CO "2"', criterionKey: getRuleLeaves(rule).at(-1).id, passingMark: 62.5, target: 40 },
];
const none = (count) => Array(count).fill(null);
const open = (sheets, name) => sheets.find((sheet) => sheet.name === name);
// The cells of a sheet by row, as far as they have something.
const readRows = ({ cells, lastRow, lastColumn }, from = 1, to = lastRow) =>
    Array.from({ length: to - from + 1 }, (_, index) =>
        Array.from(
            { length: lastColumn },
            (_, column) => cells.get(cellKey(from + index, column + 1))?.value ?? null,
        ),
    );
// Where a result differs from what the app shows, which is saved in the cell.
function findDifferences(results, sheets) {
    const isSame = (a, b) =>
        typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-8 : a === b;
    return sheets.flatMap(({ name, cells }) =>
        [...cells]
            .filter(
                ([key, cell]) => cell.formula && !isSame(results.get(`${name}!${key}`), cell.value),
            )
            .map(([key, { value }]) => [name, key, value, results.get(`${name}!${key}`)]),
    );
}

describe("a downloaded class record's formulas", () => {
    it.each(Object.entries(SETTINGS))("give the app's grades with %s", (_, settings) => {
        const rule = makeExportRule({ settings });
        const values = {
            seed: 7,
            count: 200,
            gradingPeriods: "whole-course",
            rule,
            outcomes: getOutcomes(rule),
            attendance: ATTENDANCE,
        };
        const saved = makeExportClass(values);
        const sheets = buildRecordWorkbook(saved);
        const results = recalculate(sheets);
        expect(results.size).toBeGreaterThan(3000);
        expect(findDifferences(results, sheets)).toEqual([]);

        // The same once scores are changed in the file.
        const cells = { ...saved.savedCells };
        const changed = sheets.map((sheet) => ({ ...sheet, cells: new Map(sheet.cells) }));
        const [sheet] = changed;
        saved.tasks.forEach(({ id, maxScore, title }) => {
            const [heading] = [...sheet.cells].find(([, { value }]) => value === title);
            [0, 1, 2].forEach((at) => {
                const score = at === 2 ? null : (id * 3 + at) % (maxScore + 1);
                cells[cellKey(901 + at, id)] = { saved: score, updatedAt: null };
                sheet.cells.set(cellKey(sheet.frozen.row + 1 + at, heading.split(":")[1]), {
                    value: score,
                });
            });
        });
        const expected = buildRecordWorkbook({ ...saved, savedCells: cells });
        expect(findDifferences(recalculate(changed), expected)).toEqual([]);
        expect(findDifferences(results, expected).length).toBeGreaterThan(10);
    });

    it.each([
        ["three terms", { count: 60 }],
        ["a term with no tasks", { emptyTerms: ["midterm"] }],
        ["no tasks at all", { emptyTerms: ["prelim", "midterm", "finals"] }],
        ["nobody with a score", { count: 1 }],
        ["attendance", { attendance: ATTENDANCE, gradingPeriods: "three-terms" }],
    ])("give the app's grades with %s", (_, values) => {
        const rule = makeExportRule({ settings: { gradeScale: SCALE, rounding: "whole" } });
        const sheets = buildRecordWorkbook(
            makeExportClass({ rule, outcomes: getOutcomes(rule), ...values }),
        );
        expect(findDifferences(recalculate(sheets), sheets)).toEqual([]);
    });
});

describe("the formulas at the edges", () => {
    // The app's answer and the formula's, for one student's scores out of 60 and
    // for the count of who passed.
    function compare(settings, scores) {
        const rule = makeExportRule({
            criteria: [
                { name: "TLA", weight: 30 },
                { name: "Exam", weight: 70 },
            ],
            settings,
        });
        const made = makeExportClass({ rule, count: 1, gradingPeriods: "whole-course" });
        const tasks = getRuleLeaves(rule).map(({ id }, index) => ({
            id: index + 1,
            term: "prelim",
            criterionKey: id,
            title: `Task ${index + 1}`,
            maxScore: 60,
            sequenceNumber: 1,
        }));
        const savedCells = Object.fromEntries(
            scores.map((saved, index) => [`901:${index + 1}`, { saved, updatedAt: null }]),
        );
        const sheets = buildRecordWorkbook({ ...made, tasks, savedCells });
        expect(findDifferences(recalculate(sheets), sheets)).toEqual([]);
        const [{ cells }] = sheets;
        return { sheets, grade: cells.get("5:8").value, passed: cells.get("7:8").value };
    }

    it("don't fail a grade that computers work out a hair under the passing one", () => {
        expect((0 * 0.3 + 90 * 0.7) / (0.3 + 0.7)).toBeLessThan(63);
        expect(compare({ passingGrade: 63 }, [0, 54])).toMatchObject({ grade: 63, passed: 1 });
        expect(compare({ rounding: "whole" }, [0, 51])).toMatchObject({ grade: 60 });
    });

    it("count a word typed for a score as no score, also when that counts as 0", () => {
        const { sheets } = compare({ emptyTasks: "zero" }, [null, 54]);
        sheets[0].cells.set("5:2", { value: "INC" });
        expect(findDifferences(recalculate(sheets), sheets)).toEqual([]);
    });

    it("attain a target that is reached exactly", () => {
        expect(0.58 * 100).toBeLessThan(58);
        const cells = new Map([
            ["1:1", { value: 0.58 }],
            ["1:2", { value: "", formula: getAttainedFormula("A1", { label: "CO1", target: 58 }) }],
        ]);
        expect(recalculate([{ name: "A", cells }]).get("A!1:2")).toBe("CO1: Attained");
    });
});

describe("a downloaded class record's sheets", () => {
    // Two students and a rule of two criteria, one with no tasks in Midterm.
    const makeSmall = (more = {}) => {
        const rule = makeExportRule({
            criteria: [
                {
                    name: "CO1",
                    weight: 60,
                    children: [
                        { name: "TLA", weight: 30 },
                        { name: "AT", weight: 70 },
                    ],
                },
                { name: "Exam", weight: 40 },
            ],
            settings: more.settings,
        });
        const [tla, at, exam] = getRuleLeaves(rule).map(({ id }) => id);
        const saved = makeExportClass({
            rule,
            count: 2,
            names: ["Reyes, Ana", "=Cruz, Ben"],
            emptyTerms: ["prelim", "midterm", "finals"],
            outcomes: [
                { label: "CO1", criterionKey: rule.criteria[0].id, passingMark: 75, target: 50 },
            ],
            ...more,
        });
        const task = (id, criterionKey, title, maxScore, term = "prelim") => ({
            id,
            term,
            criterionKey,
            title,
            maxScore,
            sequenceNumber: id,
        });
        const score = (value) => ({ saved: value, updatedAt: null });
        return {
            ...saved,
            tasks: [
                task(1, tla, "=TLA 1", 10),
                task(2, tla, "TLA 2", 20),
                task(3, exam, "Prelim Exam", 50),
                task(4, at, "AT 1", 10, "midterm"),
            ],
            savedCells: {
                "901:1": score(9),
                "901:2": score(16),
                "901:3": score(40),
                "902:1": score(5),
            },
        };
    };

    it("are laid out as the record shows them, by name", () => {
        const sheets = buildRecordWorkbook(makeSmall());
        expect(sheets.map(({ name }) => name)).toEqual(["Prelim", "Midterm", "Finals", "Summary"]);
        const prelim = open(sheets, "Prelim");
        expect(readRows(prelim).map((row) => row.join("|"))).toEqual(
            [
                ["CS301 BSCS-3A · Software Engineering · First Semester 2026–2027", ...none(12)],
                [null, "CO1", null, null, "Exam", "Computed", ...none(7)],
                [null, "TLA", null, "AT", ...none(9)],
                ["Number of items", 10, 20, null, 50, null, null, null, 0.18, 0.42, 0.6, 0.4, null],
                [
                    "Name of students",
                    "=TLA 1",
                    "TLA 2",
                    null,
                    "Prelim Exam",
                    "=TLA 1 %",
                    "TLA 2 %",
                    "Prelim Exam %",
                    "CO1 TLA",
                    "CO1 AT",
                    "CO1",
                    "Exam",
                    "Prelim grade",
                ],
                ["=Cruz, Ben", 5, null, null, null, 50, "", "", 50, "", 50, "", 50],
                ["Reyes, Ana", 9, 16, null, 40, 90, 80, 80, 85, "", 85, 80, 81.551724138],
                none(13),
                ["Passed", ...none(9), 1, null, 1],
                ["Failed", ...none(9), 1, null, 1],
                ["Pass rate", ...none(9), 0.5, null, 0.5],
                ["Attainment", ...none(9), "CO1: Attained", null, null],
            ].map((row) => row.join("|")),
        );
        expect(prelim.merges).toEqual([
            { top: 2, left: 2, bottom: 2, right: 4 },
            { top: 2, left: 5, bottom: 3, right: 5 },
            { top: 3, left: 2, bottom: 3, right: 3 },
            { top: 2, left: 6, bottom: 3, right: 13 },
        ]);
        expect(prelim.frozen).toEqual({ row: 5, column: 1 });
        expect(readRows(open(sheets, "Summary"), 2)).toEqual([
            ["Name of students", "Prelim grade", "Midterm grade", "Finals grade", "Final grade"],
            ["=Cruz, Ben", 50, "", "", 50],
            ["Reyes, Ana", 81.551724138, "", "", 81.551724138],
        ]);
    });

    it("put the Number of items row under the task names when the record does", () => {
        const [prelim] = buildRecordWorkbook(makeSmall(), { itemsBelow: true });
        expect(readRows(prelim, 4, 5).map((row) => row.slice(0, 3))).toEqual([
            ["Name of students", "=TLA 1", "TLA 2"],
            ["Number of items", 10, 20],
        ]);
        expect(prelim.cells.get("6:6").formula).toBe('IF(ISNUMBER(B6),B6/B$5*100,"")');
    });

    it("are only the term's and its tables when one term is asked for", () => {
        const saved = makeSmall({ settings: { gradeScale: SCALE, descriptors: DESCRIPTORS } });
        const sheets = buildRecordWorkbook(saved, { term: "midterm" });
        expect(sheets.map(({ name }) => name)).toEqual(["Midterm", "Grade tables"]);
        expect(readRows(sheets[0], 5, 5)[0]).toEqual([
            "Name of students",
            null,
            "AT 1",
            null,
            "AT 1 %",
            "CO1 TLA",
            "CO1 AT",
            "CO1",
            "Exam",
            "Midterm grade",
            "Scale",
            "Descriptor",
        ]);
        expect(readRows(sheets[1], 3)).toEqual([
            ["From", "Scale", null, "From", "Descriptor"],
            [0, "5.00", null, 0, "Did Not Meet Expectations"],
            [75, "3.00", null, 75, 'Fairly "Satisfactory"'],
            [90, "1.25", null, 90, "Outstanding"],
        ]);
    });

    it("have the final grade's scale and descriptor in the Summary", () => {
        const saved = makeSmall({ settings: { gradeScale: SCALE, descriptors: DESCRIPTORS } });
        const sheets = buildRecordWorkbook(saved);
        const [prelim, summary] = [open(sheets, "Prelim"), open(sheets, "Summary")];
        expect(readRows(summary, 2, 3)).toEqual([
            [
                "Name of students",
                "Prelim grade",
                "Midterm grade",
                "Finals grade",
                "Final grade",
                "Scale",
                "Descriptor",
            ],
            ["=Cruz, Ben", 50, "", "", 50, "5.00", "Did Not Meet Expectations"],
        ]);
        // The longest descriptor has 25 characters.
        expect(summary.widths[7]).toBe(27);
        expect(prelim.widths[prelim.lastColumn]).toBe(27);
    });

    it("show a whole grade without a decimal when the rule rounds", () => {
        const look = (saved) => {
            const sheets = buildRecordWorkbook(saved);
            return [
                sheets[0].cells.get("7:13").style,
                open(sheets, "Summary").cells.get("4:5").style,
            ];
        };
        expect(look(makeSmall({ settings: { rounding: "whole" } }))).toEqual(["whole", "whole"]);
        expect(look(makeSmall())).toEqual(["oneDecimal", "oneDecimal"]);
    });

    it("have each session's counts, the absences and the status while attendance is on", () => {
        const sessions = [
            {
                id: 2,
                term: "prelim",
                heldOn: "2026-08-24",
                marks: { 901: "absent", 902: "present" },
            },
            { id: 1, term: "prelim", heldOn: "2026-08-17", marks: { 901: "late" } },
        ];
        const savedMarks = { "901:2": "absent", "902:2": "present", "901:1": "late" };
        const saved = { ...makeSmall({ attendance: ATTENDANCE }), sessions, savedMarks };
        const [prelim, midterm] = buildRecordWorkbook(saved);
        const block = readRows(prelim, 2, 7).map((row) => row.slice(13));
        expect(block).toEqual([
            ["Attendance", null, null, null],
            [null, null, null, null],
            [null, null, null, null],
            [46251, 46258, "Absences", "Status"],
            [null, 0, 0, "Active"],
            [0.25, 1, 1.25, "Consult"],
        ]);
        expect(prelim.merges.at(-1)).toEqual({ top: 2, left: 14, bottom: 3, right: 17 });
        // A term with no sessions has nothing to show.
        expect(midterm.lastColumn).toBe(10);

        const off = { ...saved, schoolClass: { ...saved.schoolClass, attendance: null } };
        expect(buildRecordWorkbook(off)[0].lastColumn).toBe(13);
    });

    it("leave out an outcome whose criterion the rule no longer has", () => {
        const outcomes = [{ label: "CO9", criterionKey: "gone", passingMark: 75, target: 50 }];
        const [prelim] = buildRecordWorkbook(makeSmall({ outcomes }));
        const under = readRows(prelim, 9, prelim.lastRow).flat();
        expect(under.filter((value) => value !== null)).toEqual([
            ...["Passed", 1, "Failed", 1, "Pass rate", 0.5, "Attainment"],
        ]);
    });

    it("have only headings in a class with no students", () => {
        const sheets = buildRecordWorkbook({ ...makeSmall(), roster: [], savedCells: {} });
        expect(open(sheets, "Prelim").lastRow).toBe(5);
        expect(recalculate(sheets).size).toBe(3);
    });
});

describe("a rule with more criteria than a formula can hold", () => {
    const criteria = Array.from({ length: 5 }, (_, a) => ({
        name: `CO${a + 1}`,
        weight: 20,
        children: Array.from({ length: 5 }, (_, b) => ({
            name: `Part ${b + 1}`,
            weight: 20,
            children: Array.from({ length: 6 }, (_, c) => ({ name: `Task ${c + 1}`, weight: 1 })),
        })),
    }));

    it("has numbers for grades, and the sheet says so", () => {
        const saved = makeExportClass({
            rule: makeExportRule({ criteria }),
            count: 3,
            gradingPeriods: "whole-course",
        });
        const sheets = buildRecordWorkbook(saved);
        const [prelim] = sheets;
        expect(prelim.cells.get("2:1").value).toBe(
            "These grades are numbers, not formulas. They don't change when you edit a score.",
        );
        const isGrade = ([key]) => Number(key.split(":")[0]) > 6 && Number(key.split(":")[0]) < 10;
        const grades = [...prelim.cells].filter(isGrade);
        expect(grades.filter(([, { formula }]) => formula)).toEqual([]);
        expect(grades.length).toBeGreaterThan(500);
        // The last student has no grade: an empty cell, which a sum would take for 0.
        expect(open(sheets, "Summary").cells.get("5:2").value).toBe("");
        // Who passed and the Summary still follow the grades on the sheet.
        expect(findDifferences(recalculate(sheets), sheets)).toEqual([]);
        expect(recalculate(sheets).size).toBeGreaterThan(10);
    });

    it("has formulas as long as they fit", () => {
        const fewer = criteria.slice(0, 4);
        const sheets = buildRecordWorkbook(
            makeExportClass({
                rule: makeExportRule({ criteria: fewer }),
                count: 3,
                gradingPeriods: "whole-course",
            }),
        );
        const lengths = sheets.flatMap(({ cells }) =>
            [...cells.values()].map(({ formula }) => formula?.length ?? 0),
        );
        const longest = lengths.reduce((most, length) => Math.max(most, length), 0);
        expect(longest).toBeGreaterThan(6000);
        expect(longest).toBeLessThan(8192);
        expect(findDifferences(recalculate(sheets), sheets)).toEqual([]);
    });
});

describe("getFileName", () => {
    it.each([
        ["CS301", "BSCS-3A", "CS301 BSCS-3A Class Record.xlsx"],
        ["CS 301/L", 'BSCS "3A" *', "CS 301-L BSCS -3A- - Class Record.xlsx"],
        ["Peñafrancia", " 3:A? ", "Peñafrancia 3-A- Class Record.xlsx"],
    ])("names %s %s %s", (subjectCode, programSection, name) => {
        expect(getFileName({ subjectCode, programSection })).toBe(name);
    });
});
