// The rules in a whole class record file (spec/roles/professor.md §12): one for
// each way its sheets are graded, whether its final grade is the average of the
// terms, and which of the professor's rules gives the same grades.
import { buildRuleMath, getRuleLeaves } from "@/lib/rules";
import { finishTermGrade, getRuleSettings } from "@/lib/ruleSettings";
import { cellKey } from "@/lib/spreadsheet/cells";
import { findClassRecords } from "@/lib/spreadsheet/findClassRecord";
import { createCalculator } from "@/lib/spreadsheet/formulas";
import { UnknownFormula } from "@/lib/spreadsheet/formulaValues";
import { ruleFromFile } from "./ruleFromFile";

// Weights are kept to 0.01%, and a file's own rounding adds a little.
const SHARE_ROOM = 2;
// Term grades to try, far enough apart that other weights show.
const TRIED_GRADES = [60, 75, 100, 90];
// A summary's first student is near its top.
const MAX_SUMMARY_ROWS = 60;

// "Written Works" and "Written work" are the same criterion.
const cleanName = (name) =>
    name
        .toLowerCase()
        .replace(/s\b/g, "")
        .replace(/[^\p{L}\p{N}]/gu, "");

const describe = (rule) =>
    getRuleLeaves(rule)
        .map(({ name, effectiveShare }) => ({ name: cleanName(name), share: effectiveShare }))
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.share - b.share));

// Whether two rules give the same grades: the same criteria and weights, and
// settings that do the same. words: also the grade scale, descriptors and
// passing grade named in it.
function givesSame(a, b, words = []) {
    const first = describe(a);
    const second = describe(b);
    const isSameShare = first.every(
        ({ name, share }, index) =>
            second[index]?.name === name && Math.abs(second[index].share - share) <= SHARE_ROOM,
    );
    if (first.length !== second.length || !isSameShare) return false;
    const baseOf = ({ conversion, conversionBase }) =>
        conversion === "linear" ? conversionBase : 0;
    if (
        baseOf(a.settings) !== baseOf(b.settings) ||
        a.settings.componentTotals !== b.settings.componentTotals ||
        a.settings.emptyTasks !== b.settings.emptyTasks
    ) {
        return false;
    }
    for (let grade = 0; grade <= 100; grade += 0.25) {
        if (finishTermGrade(a.settings, grade) !== finishTermGrade(b.settings, grade)) return false;
    }
    return words.every(
        (name) => JSON.stringify(a.settings[name]) === JSON.stringify(b.settings[name]),
    );
}

// Whether the file's final grade is the average of its terms: "average",
// "other", or null when it has none that we can follow. parts: [{ sheet, part,
// settings }]. A term's own table and rounding come before the average.
function readFinalGrade(workbook, parts) {
    const graded = parts.filter(({ part, settings }) => part.grade && settings);
    if (graded.length < 2) return null;
    for (const sheet of workbook.sheets.filter((item) => !item.isHidden)) {
        // The first student's grade in each term.
        const keys = graded.map(({ sheet: home, part }) => {
            const key = cellKey(part.firstRow, part.grade.column);
            return home === sheet ? key : `${home.name}!${key}`;
        });
        const calculator = createCalculator(workbook, sheet, keys);
        const give = (row, column, grades) => {
            try {
                return calculator.calculate(
                    row,
                    column,
                    new Map(keys.map((key, index) => [key, grades[index % grades.length]])),
                );
            } catch (problem) {
                if (problem instanceof UnknownFormula) return null;
                throw problem;
            }
        };
        let found = null;
        for (const [key, cell] of sheet.cells) {
            const [row, column] = key.split(":").map(Number);
            if (!cell.formula || row > MAX_SUMMARY_ROWS) continue;
            if (calculator.restsOn(row, column).size < keys.length) continue;
            // Full marks in every term are 100 in a final grade.
            const top = give(row, column, [100]);
            if (typeof top !== "number" || Math.abs(top - 100) > 0.01) continue;
            const value = give(row, column, TRIED_GRADES);
            if (typeof value !== "number") continue;
            const tried = graded.map(({ settings }, index) =>
                finishTermGrade(settings, TRIED_GRADES[index % TRIED_GRADES.length]),
            );
            const mean = tried.reduce((total, grade) => total + grade, 0) / tried.length;
            if (Math.abs(value - mean) <= 0.51) return "average";
            found = "other";
        }
        if (found) return found;
    }
    return null;
}

const toRule = ({ tree, settings }) => ({ ...buildRuleMath(tree), settings });

// Everything a file says about how its class is graded:
//   records     every sheet, as findClassRecords gives it
//   choices     [{ labels, sheet, part, ...ruleFromFile }], one for each
//               different rule, with the sheets that have it
//   finalGrade  "average", "other" or null
// answers: what the professor showed for each sheet, or nothing.
export function readRules(workbook, answers = {}) {
    const records = findClassRecords(workbook, answers);
    const parts = records.flatMap(({ sheet, parts: found }) =>
        found.map((part) => ({
            sheet,
            part,
            label: found.length > 1 && part.term ? `${sheet.name}, ${part.term.name}` : sheet.name,
        })),
    );
    const read = parts.map((item) => ({
        ...item,
        ...ruleFromFile(workbook, item.sheet, item.part),
    }));
    // A sheet with formulas says more than a list of typed numbers, one we can
    // read whole more than one we can't, and one with a task in every criterion
    // more than one without.
    const prefer = (list, test) => (list.some(test) ? list.filter(test) : list);
    const best = [
        (item) => item.part.hasFormulas,
        (item) => !item.part.unsure.includes("tasks"),
        (item) => item.tree && !item.problem,
        (item) => item.part.withoutScores.length === 0,
    ].reduce(prefer, read);

    const choices = [];
    for (const { label, ...item } of best) {
        const rule = item.tree && toRule(item);
        const same = choices.find(
            (choice) =>
                rule && choice.rule && givesSame(choice.rule, rule, ["gradeScale", "descriptors"]),
        );
        if (same) same.labels.push(label);
        else choices.push({ labels: [label], rule, ...item });
    }
    return { records, choices, finalGrade: readFinalGrade(workbook, read) };
}

// The rule, from the professor's own and the templates, that gives the same
// grades as one from a file, or null. What the file doesn't show isn't compared.
export function findSameRule(choice, rules) {
    if (!choice.rule || choice.problem || !choice.check || choice.check.same < choice.check.of) {
        return null;
    }
    const { settings, notes } = choice;
    const words = ["gradeScale", "descriptors"].filter((name) => settings[name].length);
    if (!notes.notInFile.includes("passingGrade")) words.push("passingGrade");
    return (
        rules.find((rule) =>
            givesSame(choice.rule, { ...rule, settings: getRuleSettings(rule) }, words),
        ) ?? null
    );
}
