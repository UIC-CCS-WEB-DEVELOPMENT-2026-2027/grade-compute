// A downloaded class record brought back with Import from a file
// (spec/roles/professor.md §12): with nothing edited there is nothing to import.
import { describe, expect, it } from "vitest";
import { readRules } from "@/features/grade-rules/lib/readRules";
import { buildImport } from "@/features/professor/import/lib/buildImport";
import { checkGrades } from "@/features/professor/import/lib/checkGrades";
import { isSameAsClass } from "@/features/professor/import/lib/describeMatch";
import { matchFile } from "@/features/professor/import/lib/matchFile";
import { readRecords } from "@/features/professor/import/lib/readRecords";
import { EMPTY_EDITS, getRecordTasks, getSavedCells } from "@/features/professor/lib/record";
import { getSavedMarks, getStudentAttendance } from "@/features/professor/lib/recordAttendance";
import { getRuleLeaves } from "@/lib/rules";
import { readWorkbook } from "@/lib/spreadsheet/readWorkbook";
import { writeWorkbook } from "@/lib/spreadsheet/writeWorkbook";
import { getClassTerms } from "@/lib/terms";
import { makeExportClass, makeExportRule } from "@/test/exportClass";
import { makeImportClass, saveImport } from "@/test/importClass";
import { buildRecordWorkbook } from "./buildRecordWorkbook";

const ATTENDANCE = { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 };
const LINEAR = { conversion: "linear", conversionBase: 40, emptyTasks: "zero" };
const DEPED = {
    criteria: [
        { name: "Written Works", weight: 20 },
        { name: "Performance Tasks", weight: 50 },
        { name: "Examination", weight: 30 },
    ],
    settings: {
        componentTotals: true,
        rounding: "whole",
        conversion: "table",
        conversionTable: Array.from({ length: 21 }, (_, at) => ({
            min: at * 5,
            grade: 60 + at * 2,
        })),
        descriptors: [
            { min: 0, label: "Did Not Meet Expectations" },
            { min: 75, label: "Fairly Satisfactory" },
            { min: 90, label: "Outstanding" },
        ],
    },
};
const MASTERS = {
    criteria: [
        { name: "TLA", weight: 30 },
        { name: "CO1", weight: 20 },
        { name: "CO2", weight: 20 },
        { name: "Exam", weight: 30 },
    ],
    settings: {
        ...LINEAR,
        rounding: "whole",
        gradeScale: [
            { min: 0, value: "2.0" },
            { min: 90, value: "1.0" },
        ],
    },
};

async function bringBack(saved, options) {
    const bytes = await writeWorkbook(buildRecordWorkbook(saved, options), {
        savedAt: "2026-12-05T08:00:00Z",
    });
    const workbook = await readWorkbook(bytes);
    const { rule, gradingPeriods, attendance } = saved.schoolClass;
    const classData = {
        rule,
        tasks: saved.tasks,
        roster: saved.roster,
        savedCells: saved.savedCells,
        attendance,
        sessions: saved.sessions,
        savedMarks: saved.savedMarks,
        terms: getClassTerms(gradingPeriods),
        closedTerms: [],
        former: [],
        leaves: getRuleLeaves(rule),
        recordTasks: getRecordTasks(saved.tasks, EMPTY_EDITS),
    };
    const match = matchFile(readRecords(workbook), classData);
    return { workbook, match, classData, result: buildImport(match) };
}

describe("a downloaded class record, imported again", () => {
    it.each([
        ["a college rule", {}],
        ["a base and empty as 0", { rule: makeExportRule({ settings: LINEAR }) }],
        ["a Master's rule", { rule: makeExportRule(MASTERS), gradingPeriods: "whole-course" }],
        ["a DepEd rule", { rule: makeExportRule(DEPED), gradingPeriods: "three-terms" }],
        ["attendance", { attendance: ATTENDANCE }],
        ["its own counts", { attendance: { ...ATTENDANCE, absentWeight: 2, lateWeight: 1 } }],
        ["a late that is an absence", { attendance: { ...ATTENDANCE, lateWeight: 1 } }],
        ["a late that counts 0", { attendance: { ...ATTENDANCE, lateWeight: 0 } }],
        ["a term with no tasks", { emptyTerms: ["finals"] }],
        ["names that start with a sign", { names: ["=Cruz, Ana", "+Reyes, Ben", "@Santos, Cara"] }],
        ["the Number of items row below", {}, { itemsBelow: true }],
        ["one term", {}, { term: "midterm" }],
    ])("has nothing to import with %s", async (_, values, options) => {
        for (const seed of [1, 2, 3]) {
            const { match, classData, result } = await bringBack(
                makeExportClass({ seed, ...values }),
                options,
            );
            expect(match.conflicts).toEqual([]);
            expect(result.counts).toEqual({
                scores: 0,
                newTasks: 0,
                changedTasks: 0,
                newSessions: 0,
                marks: 0,
            });
            expect(isSameAsClass(match, classData)).toBe(true);
            for (const term of checkGrades(match, result.edits, classData).terms) {
                expect(term.compared).toBeGreaterThan(10);
                expect(term.same).toBe(term.compared);
            }
        }
    });

    it("is read with one student in the class, with scores or without", async () => {
        const saved = makeExportClass({ count: 2, names: ["Cruz, Ana", "Reyes, Ben"] });
        for (const student of saved.roster) {
            const { match, classData } = await bringBack({
                ...saved,
                roster: [student],
                savedCells: getSavedCells([student]),
            });
            expect(match.students.map(({ state }) => state)).toEqual(["matched"]);
            expect(match.conflicts).toEqual([]);
            expect(isSameAsClass(match, classData)).toBe(true);
        }
    });

    it("has nothing to import when its grades are only numbers", async () => {
        const parts = (count, name, children) =>
            Array.from({ length: count }, (_, at) => ({
                name: `${name} ${at + 1}`,
                weight: 1,
                children,
            }));
        const criteria = parts(5, "CO", parts(5, "Part", parts(6, "Piece")));
        const saved = makeExportClass({
            rule: makeExportRule({ criteria }),
            count: 4,
            gradingPeriods: "whole-course",
        });
        const { workbook, match, classData } = await bringBack(saved);
        expect(workbook.sheets[0].cells.get("2:1").value).toContain("not formulas");
        expect(match.conflicts).toEqual([]);
        expect(isSameAsClass(match, classData)).toBe(true);
    });

    it("leaves the students nobody marked unmarked, also when only absences were", async () => {
        const saved = makeExportClass({ attendance: ATTENDANCE });
        for (const session of saved.sessions) {
            session.marks = Object.fromEntries(
                Object.entries(session.marks).filter(([, status]) => status === "absent"),
            );
        }
        const { match, classData, result } = await bringBack({
            ...saved,
            savedMarks: getSavedMarks(saved.sessions),
        });
        expect(match.conflicts).toEqual([]);
        expect(result.counts.marks).toBe(0);
        expect(isSameAsClass(match, classData)).toBe(true);
    });

    it("brings the absences of every student into a class without any", async () => {
        const saved = makeExportClass({ attendance: ATTENDANCE, count: 30 });
        const bytes = await writeWorkbook(buildRecordWorkbook(saved), {
            savedAt: "2026-12-05T08:00:00Z",
        });
        const records = readRecords(await readWorkbook(bytes));
        const empty = makeImportClass({
            rule: saved.schoolClass.rule,
            attendance: ATTENDANCE,
            students: saved.roster.map(({ id, name }) => ({ id, name })),
        });
        const match = matchFile(records, empty);
        const isOfMarks = ({ kind }) => ["dates", "values", "marks"].includes(kind);
        expect(match.conflicts.filter(isOfMarks)).toEqual([]);
        const after = saveImport(empty, buildImport(match).edits);
        const absencesOf = ({ sessions, savedMarks }, student, term) =>
            getStudentAttendance(
                student,
                sessions.filter((each) => each.term === term).map(({ id }) => ({ ref: id })),
                EMPTY_EDITS,
                savedMarks,
                ATTENDANCE,
            ).absences;
        for (const { id } of saved.roster) {
            for (const { key } of empty.terms) {
                expect(absencesOf(after, id, key)).toBe(absencesOf(saved, id, key));
            }
        }
    });

    it("says it matches only when it does", async () => {
        const saved = makeExportClass();
        const isSame = async (change) => {
            const later = { ...saved, savedCells: { ...saved.savedCells } };
            change(later);
            const { match, classData } = await bringBack(saved);
            return isSameAsClass(match, { ...classData, savedCells: later.savedCells });
        };
        expect(await isSame(() => {})).toBe(true);
        // A score that is only in the class.
        const empty = ([, { saved: score }]) => score === null;
        const [key] = Object.entries(saved.savedCells).find(empty);
        expect(await isSame(({ savedCells }) => (savedCells[key] = { saved: 3 }))).toBe(false);
    });
});

describe("a rule made from a downloaded class record", () => {
    it.each([
        ["a college rule", { settings: LINEAR }],
        ["a Master's rule", MASTERS],
        ["a DepEd rule", DEPED],
    ])("is %s again", async (_, values) => {
        const rule = makeExportRule(values);
        const saved = makeExportClass({ rule, count: 30, gradingPeriods: "whole-course" });
        const { workbook } = await bringBack(saved);
        const [choice] = readRules(workbook).choices;
        const shape = (each) =>
            getRuleLeaves(each).map(({ path, effectiveShare }) => [...path, effectiveShare]);
        expect(shape(choice.rule)).toEqual(shape(rule));
        expect(choice.rule.settings).toMatchObject({
            ...values.settings,
            gradeScale: choice.rule.settings.gradeScale,
            descriptors: choice.rule.settings.descriptors,
            // A table of whole numbers hides that they are rounded too.
            rounding: values === DEPED ? "none" : (values.settings.rounding ?? "none"),
        });
    });
});
