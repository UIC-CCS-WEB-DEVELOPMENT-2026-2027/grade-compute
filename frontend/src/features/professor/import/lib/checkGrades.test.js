import { describe, expect, it } from "vitest";
import { readRules } from "@/features/grade-rules/lib/readRules";
import { buildImport } from "@/features/professor/import/lib/buildImport";
import { checkGrades } from "@/features/professor/import/lib/checkGrades";
import { NO_CHOICES, matchFile } from "@/features/professor/import/lib/matchFile";
import { readRecords } from "@/features/professor/import/lib/readRecords";
import { buildRuleMath, ruleToTree } from "@/lib/rules";
import { readWorkbook } from "@/lib/spreadsheet/readWorkbook";
import { STUDENTS, collegeSheets, mastersSheets } from "@/test/classRecordFiles";
import { makeImportClass, saveImport } from "@/test/importClass";
import { makeTermSheet } from "@/test/importFiles";
import { readTestFile } from "@/test/readTestFile";
import { makeWorkbook } from "@/test/workbook";

// A file, and a class graded by the rule in it. change(rule) gives another rule.
function open(workbook, { change = (rule) => rule, ...values } = {}) {
    const [{ rule }] = readRules(workbook).choices;
    const classData = makeImportClass({ rule: change(rule), students: STUDENTS, ...values });
    const records = readRecords(workbook);
    const check = (choices = NO_CHOICES) => {
        const match = matchFile(records, classData, choices);
        return checkGrades(match, buildImport(match, { isPreview: true }).edits, classData);
    };
    return { classData, records, check };
}
const withSettings = (settings) => (rule) => ({
    ...rule,
    settings: { ...rule.settings, ...settings },
});

describe("checkGrades", () => {
    it.each([
        ["college.xlsx, saved by Excel", () => readWorkbook(readTestFile("college.xlsx"))],
        ["the same sheets worked out here", () => makeWorkbook(collegeSheets())],
    ])("finds every grade of %s the same", async (_, read) => {
        const { check } = open(await read());
        const { terms, cause } = check();
        expect(terms).toEqual(
            ["prelim", "midterm", "finals"].map((term, index) => ({
                id: `${["Prelim", "Midterm", "Finals"][index]}#0`,
                term,
                compared: 8,
                same: 8,
                different: [],
            })),
        );
        expect(cause).toBeNull();
    });

    it("finds a rounded grade the same", () => {
        // One of the eight has no name.
        const { check } = open(makeWorkbook(mastersSheets()), { gradingPeriods: "whole-course" });
        expect(check().terms).toMatchObject([{ term: "prelim", compared: 7, same: 7 }]);
    });

    it("compares what is saved already, and the scores that wait for a choice", () => {
        const workbook = makeWorkbook(collegeSheets());
        const { classData, records } = open(workbook);
        const match = matchFile(records, classData);
        const saved = saveImport(classData, buildImport(match).edits);
        const [cell] = Object.keys(saved.scores);
        const changed = makeImportClass({
            ...saved,
            students: saved.roster.map(({ id, name }) => ({ id, name })),
            scores: { ...saved.scores, [cell]: 1 },
        });
        const next = matchFile(records, changed);
        expect(next.conflicts).toHaveLength(1);
        const preview = buildImport(next, { isPreview: true }).edits;
        expect(checkGrades(next, preview, changed).terms[0].same).toBe(8);

        // Keeping the saved score, one grade isn't the file's any more.
        const answers = { [next.conflicts[0].id]: { action: "keep" } };
        const kept = matchFile(records, changed, { ...NO_CHOICES, answers });
        const { terms, cause } = checkGrades(kept, buildImport(kept).edits, changed);
        expect(terms[0]).toMatchObject({ compared: 8, same: 7 });
        expect(terms[0].different).toHaveLength(1);
        expect(terms[0].different[0].file).toBeGreaterThan(terms[0].different[0].grade);
        expect(cause).toBeNull();
    });

    it("lists everyone when one weight is wrong", () => {
        const change = (rule) => {
            const tree = ruleToTree(rule);
            const exam = tree.children.find(({ name }) => name === "Exam");
            const others = tree.children.filter((child) => child !== exam);
            exam.share += 300;
            others[0].share -= 300;
            return { ...buildRuleMath(tree), settings: rule.settings };
        };
        const { terms, cause } = open(makeWorkbook(collegeSheets()), { change }).check();
        expect(terms[0].same).toBeLessThan(3);
        expect(terms[0].different[0]).toEqual({
            name: expect.any(String),
            file: expect.any(Number),
            grade: expect.any(Number),
        });
        expect(cause).toBeNull();
    });

    it("says once that only the file counts empty scores as 0", () => {
        const { check } = open(makeWorkbook(collegeSheets()), {
            change: withSettings({ emptyTasks: "skip" }),
        });
        const { terms, cause } = check();
        expect(terms[0].different.length).toBeGreaterThan(0);
        expect(cause).toBe("fileCountsEmpty");
    });

    // The means of a file that leaves empty scores out.
    const makeSkipping = (more = []) => {
        const sheet = makeTermSheet(
            "Prelim",
            [
                [
                    "Quizzes",
                    [
                        ["Quiz 1", 10],
                        ["Quiz 2", 10],
                        ["Quiz 3", 10],
                    ],
                ],
                ["Exam", [["Exam", 50]]],
            ],
            STUDENTS.map((student, index) => [
                student,
                [5 + (index % 5), index === 2 ? null : 4 + (index % 6), 8, 30 + index, ...more],
            ]),
        );
        sheet.rows[1].push("Grade");
        return sheet;
    };

    it("says once that only the rule counts empty scores as 0", () => {
        const sheet = makeSkipping();
        sheet.rows.slice(3).forEach((row, index) => {
            const at = index + 4;
            row.push(`=AVERAGE(B${at}:D${at})/10*40+E${at}/E$3*60`);
        });
        const { check } = open(makeWorkbook([sheet]), {
            change: withSettings({ emptyTasks: "zero" }),
        });
        expect(check()).toMatchObject({ cause: "ruleCountsEmpty", terms: [{ same: 7 }] });
    });

    it("says when the file counts its tasks without scores", () => {
        const sheet = makeSkipping();
        sheet.rows.slice(3).forEach((row, index) => {
            const at = index + 4;
            row[3] = null;
            row.push(`=(B${at}+C${at}+D${at})/30*40+E${at}/E$3*60`);
        });
        const { check, records, classData } = open(makeWorkbook([sheet]), {
            change: withSettings({ emptyTasks: "zero" }),
        });
        expect(check()).toMatchObject({ cause: "emptyTasks", terms: [{ same: 0 }] });
        const empty = matchFile(records, classData).parts[0].tasks.find(
            ({ state }) => state === "empty",
        );
        expect(check({ ...NO_CHOICES, added: [empty.id] })).toMatchObject({
            cause: null,
            terms: [{ same: 8 }],
        });
    });

    it("has nothing to compare without grades in the file", () => {
        const sheet = makeTermSheet(
            "Prelim",
            [
                [
                    "Quizzes",
                    [
                        ["Quiz 1", 10],
                        ["Quiz 2", 10],
                        ["Quiz 3", 10],
                    ],
                ],
            ],
            STUDENTS.map((student, index) => [student, [index, index + 1, index + 2]]),
        );
        const { check } = open(makeWorkbook([sheet]));
        expect(check()).toEqual({ terms: [], cause: null });
    });
});
