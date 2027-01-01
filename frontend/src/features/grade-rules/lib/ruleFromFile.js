// Makes a grading rule from one class record found in a file, and checks it
// against the file's own grades (spec/roles/professor.md §12). Nothing is
// saved: the professor sees the rule in the editor first.
import { calculateOfficialGrade } from "@/lib/grades";
import { buildRuleMath, createTree } from "@/lib/rules";
import { DEFAULT_RULE_SETTINGS, finishTermGrade } from "@/lib/ruleSettings";
import { openPart } from "@/lib/spreadsheet/findClassRecord";
import { UnknownFormula } from "@/lib/spreadsheet/formulaValues";
import { measureTasks, readCriteria, readCriteriaFromHeadings } from "./criteriaFromFile";
import { readGradeSteps } from "./gradeSteps";

const CHECKED_STUDENTS = 500;
// Grades further apart than this, before rounding, don't match.
const ROOM = 0.1;
const BASES_TO_TRY = [0, 40, 50, 60];
const BONUS = /\b(?:bonus|extra|incentives?|additional|plus)\b/i;
// The settings a rule starts with when nothing in the file says.
const ALL_SETTINGS = ["conversion", "componentTotals", "emptyTasks", "rounding", "passingGrade"];

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

// The same made-up students every time, so the same file says the same thing.
function makeRandom() {
    let seed = 20270102;
    return () => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed / 2147483648;
    };
}

// Scores for one made-up student: mostly fair ones, some low, one in ten empty.
function makeScores(full, random) {
    return full.map((items) => {
        if (random() < 0.1) return null;
        const lowest = random() < 0.2 ? 0 : 0.4;
        return Math.round(items * (lowest + random() * (1 - lowest)));
    });
}

// A rule's grade for some scores, before its table and rounding. leafOf: each
// task's criterion id, or null for one that isn't counted.
function gradeWith(rule, leafOf, scores, full) {
    const term = {};
    scores.forEach((score, index) => {
        if (leafOf[index] === null) return;
        term[leafOf[index]] ??= [];
        term[leafOf[index]].push({ id: index, maxScore: full[index], officialScore: score });
    });
    return calculateOfficialGrade({ grades: { prelim: term } }, "prelim", rule);
}

// The tree for some criteria, with each task's criterion and the criteria whose
// names were shortened. Null when a rule can't hold them.
function plant(criteria, taskCount) {
    const tree = criteria && createTree(criteria);
    if (!tree || !buildRuleMath(tree).ok) return null;
    const leafOf = Array(taskCount).fill(null);
    const shortened = [];
    const visit = (nodes, sources) =>
        nodes.forEach((node, index) => {
            const source = sources[index];
            if (source.isShortened) shortened.push(node.id);
            if (node.children.length) visit(node.children, source.children);
            else source.tasks.forEach((task) => (leafOf[task] = node.id));
        });
    visit(tree.children, criteria);
    return { tree, leafOf, shortened };
}

const makeRule = (tree, settings) => ({ ...buildRuleMath(tree), settings });

// How a table for lifted grades reads for grades that aren't: a rule has a base
// or a table, not both, and the two give the same.
function lowerTable(rows, base) {
    const lowered = rows.map((row) => ({
        ...row,
        min: Math.max(0, Math.round(((row.min - base) / (100 - base)) * 10000) / 100),
    }));
    return lowered.slice(lowered.findLastIndex((row) => row.min === 0));
}

// The columns that add to a grade that is already full.
function findBonus(readRaw, tasks, full) {
    const top = readRaw(full);
    const possible = tasks.map(
        ({ title, items }) => BONUS.test(title) || (items === null && isNumber(top) && top > 100.5),
    );
    if (!possible.includes(true) || !possible.includes(false)) return [];
    const without = readRaw(full.map((items, index) => (possible[index] ? 0 : items)));
    if (!isNumber(without) || Math.abs(without - 100) > 0.5) return [];
    return tasks.filter((_, index) => possible[index]);
}

// An unscored task: counted as 0, or left out. isSkipped: the columns with no
// scores to take away.
function readEmptyTasks(readRaw, full, measured, isSkipped) {
    const filled = full.map((items, index) => (isSkipped[index] ? null : items));
    let zero = 0;
    let skip = 0;
    full.forEach((_, index) => {
        if (measured.shares[index] < 1e-5 || isSkipped[index]) return;
        const value = readRaw(filled.map((score, at) => (at === index ? null : score)));
        if (!isNumber(value)) return;
        if (Math.abs(value - measured.top) < 1e-6) skip += 1;
        else zero += 1;
    });
    return zero > skip ? "zero" : "skip";
}

function fromFormulas(workbook, sheet, part) {
    const everything = openPart(workbook, sheet, part);
    const { column } = part.grade;
    const steps = readGradeSteps(workbook, sheet, everything, column);
    const bonus = findBonus(steps.readRaw, everything.tasks, everything.full);
    const keep = (_, index) => !bonus.includes(everything.tasks[index]);
    const tasks = everything.tasks.filter(keep);
    const full = everything.full.filter(keep);
    const canSetItems = everything.canSetItems.filter(keep);
    const readRaw = (scores, items = full) => {
        const putBack = (values, fill) =>
            everything.tasks.map((task, index) =>
                bonus.includes(task) ? fill(index) : values[tasks.indexOf(task)],
            );
        return steps.readRaw(
            putBack(scores, () => null),
            putBack(items, (index) => everything.full[index]),
        );
    };

    // A criterion with no tasks yet is part of the rule, but has no scores.
    const isBlank = tasks.map(
        (task, index) => part.withoutScores.includes(task) && !canSetItems[index],
    );
    const measured = measureTasks(readRaw, { full, canSetItems, isBlank });
    if (!measured) return { problem: { kind: "weights" } };
    // Full marks that aren't 100 can't be told from highest scores we don't know.
    const isItemsKnown = tasks.every(({ items }, index) => items !== null || canSetItems[index]);
    if (!isItemsKnown && Math.abs(measured.top - 100) > 0.5) return { problem: { kind: "items" } };

    const { uses, together } = everything.rowFormulas;
    const used = new Set([column, ...uses.get(column)]);
    const { criteria, useTotals } = readCriteria(
        tasks,
        together.filter((item) => used.has(item.column)),
        measured,
        everything.hasTotals,
    );
    const planted = plant(criteria, tasks.length);
    if (!planted) return { problem: { kind: "shape" } };

    const { tree, leafOf, shortened } = planted;
    // The scores may be lifted one by one, and the whole grade once more after.
    const isLifted = measured.base > 0 || steps.lift > 0;
    const liftBy = (base) => (grade) => (grade * (100 - base)) / 100 + base;
    const finalLift = liftBy(steps.lift);
    const base = Math.round(finalLift(measured.base) * 100) / 100;
    const lifting =
        isLifted && base > 0 && base < 100 ? { conversion: "linear", conversionBase: base } : {};
    const settings = {
        ...DEFAULT_RULE_SETTINGS,
        componentTotals: useTotals,
        emptyTasks: readEmptyTasks(readRaw, full, measured, isBlank),
        ...lifting,
        ...steps.settings,
    };
    if (settings.conversion === "table") {
        settings.conversionBase = null;
        settings.conversionTable = lowerTable(settings.conversionTable, measured.base);
    }

    // The steps after that: every grade must end as it does in the file. Tried
    // away from whole and quarter grades, where a table's rows start.
    const isFinishedSame = () => {
        const toRaw = liftBy(measured.base);
        for (let grade = 0.13; grade < 100; grade += 0.25) {
            const file = steps.finish(toRaw(grade));
            const here = finishTermGrade(
                settings,
                settings.conversion === "linear" ? liftBy(base)(grade) : grade,
            );
            if (!isNumber(file) || Math.abs(file - here) > ROOM) return false;
        }
        return true;
    };

    // The check: the same made-up students, graded by the rule and by the file.
    const plain = makeRule(tree, {
        ...settings,
        conversion: "none",
        rounding: "none",
        ...lifting,
    });
    const scored = leafOf.map((leaf, index) => (isBlank[index] ? null : leaf));
    const random = makeRandom();
    const check = { same: 0, of: 0, example: null, isOwnStudents: false };
    // A file may show no grade until the exam is scored; those say nothing.
    for (let tries = 0; check.of < CHECKED_STUDENTS && tries < CHECKED_STUDENTS * 3; tries += 1) {
        const scores = makeScores(full, random).map((score, index) =>
            isBlank[index] ? null : score,
        );
        const raw = readRaw(scores);
        const here = gradeWith(plain, scored, scores, full);
        if (!isNumber(raw) || here === null) continue;
        const file = finalLift(raw);
        check.of += 1;
        if (Math.abs(file - here) <= ROOM) check.same += 1;
        else check.example ??= { file, here };
    }
    return {
        tree,
        settings,
        notes: {
            shortened,
            notInFile: "passingGrade" in steps.settings ? [] : ["passingGrade"],
            isTyped: false,
            hasWeights: true,
            isLowestDropped: measured.isLowestDropped,
            bonus: bonus.map(({ title }) => title),
            isUnclear: steps.isUnclear || !isFinishedSame(),
        },
        check: check.of ? check : null,
    };
}

// The settings that give the most of some typed grades. graded: the students'
// [{ grade, scores }]. Returns { same, example, settings }.
function findSettings(graded, { tree, leafOf, full, room }) {
    let best = null;
    for (const base of BASES_TO_TRY) {
        for (const componentTotals of [false, true]) {
            for (const emptyTasks of ["skip", "zero"]) {
                const settings = {
                    ...DEFAULT_RULE_SETTINGS,
                    componentTotals,
                    emptyTasks,
                    ...(base ? { conversion: "linear", conversionBase: base } : {}),
                };
                const rule = makeRule(tree, settings);
                let same = 0;
                let example = null;
                for (const { grade, scores } of graded) {
                    const here = gradeWith(rule, leafOf, scores, full);
                    if (here === null) continue;
                    if (Math.abs(here - grade) <= room) same += 1;
                    else example ??= { file: grade, here };
                }
                if (!best || same > best.same) best = { same, example, settings };
            }
        }
    }
    return best;
}

// A file whose grades are typed, or whose formulas we can't follow: the weights
// come from the headings. Typed grades are then checked for the file's own
// students.
function fromHeadings(workbook, sheet, part, hasTypedGrades) {
    const { view, full, tasks } = openPart(workbook, sheet, part);
    const { criteria, hasWeights } = readCriteriaFromHeadings(tasks, part.percents);
    const planted = plant(criteria, tasks.length);
    if (!planted) return null;
    const { tree, leafOf, shortened } = planted;

    const graded =
        hasTypedGrades && part.grade
            ? part.students.flatMap(({ row }) => {
                  const grade = view.getTypedNumber(row, part.grade.column);
                  const scores = tasks.map((task) => view.getTypedNumber(row, task.column));
                  return grade === null || scores.every((score) => score === null)
                      ? []
                      : [{ grade, scores }];
              })
            : [];
    const isWhole = graded.length > 0 && graded.every(({ grade }) => Number.isInteger(grade));
    const room = isWhole ? 0.5 + 1e-9 : ROOM;
    const best = findSettings(graded, { tree, leafOf, full, room });
    const isShown = graded.length > 0 && best.same === graded.length;
    return {
        tree,
        settings: { ...best.settings, rounding: isWhole && best.same ? "whole" : "none" },
        notes: {
            shortened,
            notInFile: isShown ? ["passingGrade"] : ALL_SETTINGS,
            isTyped: hasTypedGrades,
            hasWeights,
            isLowestDropped: false,
            bonus: [],
            isUnclear: false,
        },
        check: graded.length
            ? { same: best.same, of: graded.length, example: best.example, isOwnStudents: true }
            : null,
    };
}

// The rule in one part of a file (findClassRecord):
//   tree, settings   what the rule editor starts from, or null when the
//                    headings don't give criteria a rule can hold
//   notes            { shortened: [criterion ids], notInFile: [settings],
//                    isTyped, hasWeights, isLowestDropped, bonus: [titles],
//                    isUnclear: a later step we couldn't follow }
//   check            { same, of, example: { file, here } | null, isOwnStudents },
//                    or null with nothing to compare
//   problem          null, or { kind: "formula", cell, name } for a formula we
//                    can't read, { kind: "weights" } for formulas that give no
//                    grade, { kind: "items" } for highest scores we don't
//                    know, { kind: "shape" } for criteria a rule can't hold
// With a problem, the criteria come from the headings and the weights are left
// to type.
export function ruleFromFile(workbook, sheet, part) {
    let problem = null;
    if (part.hasFormulas) {
        try {
            const result = fromFormulas(workbook, sheet, part);
            if (!result.problem) return { ...result, problem: null };
            problem = result.problem;
        } catch (error) {
            if (!(error instanceof UnknownFormula)) throw error;
            problem = { kind: "formula", cell: error.cell, name: error.functionName };
        }
    }
    const result = fromHeadings(workbook, sheet, part, !part.hasFormulas);
    if (!result) {
        return { tree: null, settings: null, notes: null, check: null, problem: { kind: "shape" } };
    }
    return { ...result, problem };
}
