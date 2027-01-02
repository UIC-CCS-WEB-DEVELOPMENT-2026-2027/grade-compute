// What a class record file does with a term grade once it is added up: rounds
// it, looks it up in a table, or turns it into another scale or a word
// (spec/roles/professor.md §12). The file's own formulas are tried with grades
// of our choosing, so it doesn't matter how they are written.
import { cellKey } from "@/lib/spreadsheet/cells";
import { createCalculator } from "@/lib/spreadsheet/formulas";
import { walkFormula } from "@/lib/spreadsheet/parseFormula";

// Grades are tried this far apart, and where the result changes is then
// narrowed down. No table in use has a row smaller than this.
const STEP = 0.25;
const MAX_STEPS = 200;
// What a rule can hold (spec/api.md §5.5).
const MAX_SCALE_ROWS = 50;
const MAX_WORD_ROWS = 20;
const MAX_WORD = 30;

const keyOf = (node) => JSON.stringify(node);
const COMPARES = new Set(["=", "<>", "<", ">", "<=", ">="]);
// Functions that turn one grade into another, or a word.
const TURNS = new Set(
    (
        "IF IFS SWITCH CHOOSE IFERROR IFNA AND OR NOT ROUND ROUNDUP ROUNDDOWN TRUNC INT CEILING " +
        "CEILING.MATH FLOOR FLOOR.MATH MROUND MIN MAX VLOOKUP HLOOKUP LOOKUP INDEX MATCH XLOOKUP N VALUE"
    ).split(" "),
);

// The part of a grade's formula that adds up the scores, without the rounding,
// the lookups and the tests around it. isLive(part): whether scores are in it.
export function findCore(node, isLive) {
    const pick = (parts) => {
        const cores = parts
            .filter((part) => part && isLive(part))
            .map((part) => findCore(part, isLive));
        return new Set(cores.map(keyOf)).size === 1 ? cores[0] : null;
    };
    if (node.type === "operator" && COMPARES.has(node.sign)) {
        return pick([node.left, node.right]) ?? node;
    }
    if (node.type !== "call" || !TURNS.has(node.name)) return node;
    if (node.name === "IF" || node.name === "IFS") {
        // What it gives comes first. A test about something else, such as an
        // empty exam, is only a guard.
        const results = node.parts.filter((part, index) =>
            node.name === "IF" ? index > 0 : index % 2 === 1,
        );
        if (results.some((part) => part && isLive(part))) return pick(results) ?? node;
    }
    return pick(node.parts) ?? node;
}

// Where the results of give(grade) change, over grades from 0 to 100:
// { rows: [{ min, value }] }, or { isSmooth: true } when nearly every grade has
// its own. Empty results are left out.
function findSteps(give) {
    const rows = [];
    let before = give(0);
    rows.push({ min: 0, value: before });
    for (let grade = STEP; grade <= 100; grade += STEP) {
        const value = give(grade);
        if (value === before) continue;
        let low = grade - STEP;
        let high = grade;
        while (high - low > 1e-5) {
            const middle = (low + high) / 2;
            if (give(middle) === before) low = middle;
            else high = middle;
        }
        rows.push({ min: Math.round(high * 100) / 100, value });
        before = value;
        if (rows.length > MAX_STEPS) return { isSmooth: true };
    }
    return { rows };
}

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

function isNearly(give, expected, room) {
    for (let grade = 0; grade <= 100; grade += STEP) {
        const value = give(grade);
        if (!isNumber(value) || Math.abs(value - expected(grade)) > room) return false;
    }
    return true;
}

// How a function of the grade behaves:
//   { kind: "same" }               the grade itself, to a decimal or two
//   { kind: "whole" }              rounded to a whole number
//   { kind: "line", base, isWhole }  lifted: grade × (100 − base) + base, and
//                                  whether it is then a whole number
//   { kind: "table", rows }        whole percentages from a table
//   { kind: "scale", rows }        another scale, such as 1.0 to 5.0
//   { kind: "words", rows }        words, such as Passed
//   { kind: "other" }
function describe(give) {
    if (isNearly(give, (grade) => grade, 0.051)) return { kind: "same" };
    if (isNearly(give, (grade) => Math.round(grade), 1e-6)) return { kind: "whole" };
    const zero = give(0);
    if (isNumber(zero) && zero > 0 && zero < 100) {
        const line = (grade) => (grade * (100 - zero)) / 100 + zero;
        if (isNearly(give, line, 0.051)) return { kind: "line", base: zero, isWhole: false };
        // Half way, either whole number will do: our line has its own tiny error.
        const isWhole = isNearly(
            (grade) => (Number.isInteger(give(grade)) ? give(grade) - line(grade) : NaN),
            () => 0,
            0.5 + 1e-6,
        );
        if (isWhole) return { kind: "line", base: zero, isWhole: true };
    }
    const { rows, isSmooth } = findSteps(give);
    if (isSmooth) return { kind: "other" };
    const given = rows.filter(
        ({ value }) => isNumber(value) || (typeof value === "string" && value.trim()),
    );
    if (given.length < 2) return { kind: "other" };
    // A grade too low for the first row has no result of its own.
    given[0] = { ...given[0], min: 0 };
    const numbers = given.map(({ value }) => (typeof value === "string" ? Number(value) : value));
    if (numbers.some((number) => !Number.isFinite(number))) return { kind: "words", rows: given };
    const isRising = numbers.every((number, index) => index === 0 || number >= numbers[index - 1]);
    if (isRising && numbers.at(-1) > 10 && numbers.at(-1) <= 100) {
        return {
            kind: "table",
            rows: given.map((row, index) => ({ ...row, value: numbers[index] })),
        };
    }
    return { kind: "scale", rows: given };
}

const PASSED = /^(?:pass(?:ed|ing)?|p|credit(?:ed)?)\b/i;
const NOT_PASSED =
    /\b(?:fail(?:ed|ing|ure)?|no\s+credit|not\s+pass(?:ed)?|below|did\s+not\s+meet|retake|repeat)\b|^f$/i;

// The lowest grade with a passing word, or null when the words don't say.
function readPassingGrade(rows) {
    const passed = rows.find(({ value }) => PASSED.test(value.trim()) && !NOT_PASSED.test(value));
    if (passed) return passed.min;
    const lastFailed = rows.findLastIndex(({ value }) => NOT_PASSED.test(value));
    return rows[lastFailed + 1] && lastFailed !== -1 ? rows[lastFailed + 1].min : null;
}

// "1.0", "1.25": as many decimals as the scale needs, at least one when it has
// any.
function writeScale(rows) {
    const numbers = rows.map(({ value }) => Number(value));
    const decimals = Math.max(
        ...numbers.map(
            (number) => (String(Math.round(number * 1000) / 1000).split(".")[1] ?? "").length,
        ),
    );
    return rows.map(({ min, value }) => ({ min, value: Number(value).toFixed(decimals) }));
}

const merge = (rows, key) =>
    rows.filter((row, index) => index === 0 || row[key] !== rows[index - 1][key]);

// The steps of a file's grade:
//   readRaw(scores, items): the added-up grade, before any step, from 0 to 100
//   settings: conversion, conversionTable, rounding, gradeScale, descriptors and
//     passingGrade, as far as the file shows them
//   lift: the base that a later step lifts the grade to (usually 0), when it
//     isn't already in the conversion table
//   finish(grade): the file's own grade after these steps
//   isUnclear: a later step we couldn't follow, or a scale or words too long for
//     a rule
// opened: the part (openPart). gradeColumn: its grade.
export function readGradeSteps(workbook, sheet, opened, gradeColumn) {
    const { rowFormulas, calculator, makeValues, full } = opened;
    const { row, formulas, typed } = rowFormulas;
    const typedKeys = typed.map((column) => cellKey(row, column));
    const scores = createCalculator(workbook, sheet, typedKeys);
    const tree = formulas.get(gradeColumn);
    const core = findCore(tree, (part) => scores.partRestsOn(part).size > 0);
    const fullValues = makeValues(full);

    const coreKey = keyOf(core);
    const replaceCore = (value) => {
        const replaced = new Map();
        walkFormula(tree, (node) => {
            if (keyOf(node) === coreKey) replaced.set(node, value);
        });
        return calculator.calculate(row, gradeColumn, fullValues, replaced);
    };
    const readCore = (given, items = null) =>
        calculator.calculatePart(core, row, gradeColumn, makeValues(given, items));

    // A grade kept as a fraction (0.85) counts as its percentage.
    const top = readCore(full);
    const scale = isNumber(top) && Math.abs(top - 1) < 0.005 ? 100 : 1;
    const toPercent = (value) => (isNumber(value) && scale === 100 ? value * 100 : value);
    const give = (grade) => toPercent(replaceCore(grade / scale));

    // The columns after the grade that rest on it and on nothing else.
    const gradeKey = cellKey(row, gradeColumn);
    const later = createCalculator(workbook, sheet, [...typedKeys, gradeKey]);
    const after = [...formulas.keys()]
        .filter((column) => {
            const rests = later.restsOn(row, column);
            return column !== gradeColumn && rests.size === 1 && rests.has(gradeKey);
        })
        .sort((a, b) =>
            rowFormulas.uses.get(a).has(b) ? 1 : rowFormulas.uses.get(b).has(a) ? -1 : a - b,
        );
    const steps = [
        give,
        ...after.map((column) => (grade) => {
            const graded = replaceCore(grade / scale);
            return later.calculate(row, column, new Map([...fullValues, [gradeKey, graded]]));
        }),
    ].map((run) => {
        const asPercent = (grade) => {
            const value = run(grade);
            return isNumber(value) && scale === 100 && value <= 1 && value >= 0
                ? value * 100
                : value;
        };
        const known = describe(run);
        return known.kind === "other" && scale === 100
            ? { give: asPercent, ...describe(asPercent) }
            : { give: run, ...known };
    });

    const settings = {};
    let lift = 0;
    let finish = (grade) => grade;
    let isUnclear = false;
    for (const step of steps) {
        if (step.kind === "line") {
            lift = step.base;
            settings.rounding = step.isWhole ? "whole" : "none";
            finish = step.give;
        } else if (step.kind === "whole") {
            settings.rounding = "whole";
            finish = step.give;
        } else if (step.kind === "table") {
            lift = 0;
            settings.conversion = "table";
            settings.conversionTable = merge(
                step.rows.map(({ min, value }) => ({ min, grade: value })),
                "grade",
            );
            settings.rounding = "none";
            finish = step.give;
        } else if (step.kind === "other") isUnclear = true;
    }
    // Scales and words are kept by the grade that is shown, after the steps above.
    const byShownGrade = (rows) => {
        const shown = rows.map((row) => ({
            ...row,
            min: row.min === 0 ? 0 : Math.round(finish(row.min + 1e-6) * 100) / 100,
        }));
        return shown.filter((row, index) => index === 0 || row.min > shown[index - 1].min);
    };
    const scaleStep = steps.find((step) => step.kind === "scale");
    if (scaleStep) {
        const rows = merge(writeScale(byShownGrade(scaleStep.rows)), "value");
        if (rows.length > MAX_SCALE_ROWS) isUnclear = true;
        else settings.gradeScale = rows;
    }
    const wordStep = steps.find((step) => step.kind === "words");
    if (wordStep) {
        const rows = byShownGrade(wordStep.rows).map(({ min, value }) => ({
            min,
            value: String(value).trim(),
        }));
        const words = merge(
            rows.map(({ min, value }) => ({ min, label: value.slice(0, MAX_WORD) })),
            "label",
        );
        if (words.length > MAX_WORD_ROWS) isUnclear = true;
        else settings.descriptors = words;
        const passing = readPassingGrade(rows);
        if (passing !== null) settings.passingGrade = passing;
    }

    return {
        readRaw: (given, items) => toPercent(readCore(given, items)),
        settings,
        lift,
        finish,
        isUnclear,
    };
}
