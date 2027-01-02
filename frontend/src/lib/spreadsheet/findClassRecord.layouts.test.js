// Layouts nobody has seen before (owner, 2027-01-02: "the file being imported
// might not have the same format as the two files we are referencing"). Each is
// either read right or says what it isn't sure of.
import { describe, expect, it } from "vitest";
import { makeRandomClassRecord } from "@/test/randomClassRecord";
import { makeWorkbook } from "@/test/workbook";
import { findClassRecord } from "./findClassRecord";

const LAYOUTS = 200;

const sameList = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// What is wrong in a found part: [] when nothing is.
function findMistakes({ parts }, truth, options) {
    if (parts.length !== truth.parts.length) return [["tasks", `${parts.length} parts`]];
    const mistakes = [];
    parts.forEach((part, index) => {
        const real = truth.parts[index];
        const columns = real.tasks.map(({ column }) => column);
        const add = (kind, found, wanted) =>
            mistakes.push([kind, JSON.stringify(found), JSON.stringify(wanted)]);
        const foundColumns = part.tasks.map(({ column }) => column);
        if (!sameList(foundColumns, columns)) add("tasks", foundColumns, columns);
        else {
            const items = part.tasks.map((task) => task.items);
            const realItems = real.tasks.map((task) => task.items);
            // A file that doesn't say may leave them empty, never make them up.
            const isRight = items.every(
                (item, at) => item === realItems[at] || (options.items === "none" && item === null),
            );
            if (!isRight) add("items", items, realItems);
            const groups = part.tasks.map((task) => task.groups.at(-1)?.name ?? task.title);
            const realGroups = real.groups.flatMap(({ name, columns: all }) => all.map(() => name));
            if (!sameList(groups, realGroups)) add("tasks", groups, realGroups);
        }
        const rows = part.students.map(({ row }) => row);
        if (!sameList(rows, truth.studentRows)) add("names", rows, truth.studentRows);
        else if (
            options.names !== "formula" &&
            !sameList(
                part.students.map(({ name }) => name),
                truth.names,
            )
        ) {
            add("names", part.students[0].name, truth.names[0]);
        }
        if (part.grade?.column !== real.gradeColumn) add("grade", part.grade, real.gradeColumn);
        if (real.term && part.term?.name !== real.term) add("tasks", part.term, real.term);
    });
    return mistakes;
}

describe("findClassRecord, in layouts nobody has seen", () => {
    const results = Array.from({ length: LAYOUTS }, (_, index) => {
        const { sheets, truth, options } = makeRandomClassRecord(index + 1);
        const workbook = makeWorkbook(sheets);
        const found = findClassRecord(workbook, workbook.sheets[0]);
        const unsure = new Set(found.parts.flatMap((part) => part.unsure));
        const mistakes = findMistakes(found, truth, options);
        return { seed: index + 1, options, found, unsure, mistakes };
    });

    it("reads none wrong without saying so", () => {
        const silent = results.filter(
            ({ found, mistakes, unsure }) =>
                found.parts.length > 0 && mistakes.some(([kind]) => !unsure.has(kind)),
        );
        expect(silent.map(({ seed, mistakes, options }) => ({ seed, mistakes, options }))).toEqual(
            [],
        );
    });

    // Each one it couldn't read by itself can be finished in Show where things
    // are (T-JM-230). Only the headings are still read from the sheet.
    it("reads the rest right once the professor has shown where things are", () => {
        const asked = results.filter(
            ({ found, mistakes, unsure }) => !found.parts.length || mistakes.length || unsure.size,
        );
        const wrong = asked.flatMap(({ seed }) => {
            const { sheets, truth } = makeRandomClassRecord(seed);
            const workbook = makeWorkbook(sheets);
            const tasks = truth.parts.flatMap((part) => part.tasks);
            const answers = {
                nameColumns: truth.nameColumns,
                firstRow: truth.studentRows[0],
                lastRow: truth.studentRows.at(-1),
                itemsRow: null,
                taskColumns: tasks.map(({ column }) => column),
                gradeColumns: truth.parts.map(({ gradeColumn }) => gradeColumn),
                items: Object.fromEntries(tasks.map(({ column, items }) => [column, items])),
            };
            const { parts } = findClassRecord(workbook, workbook.sheets[0], answers);
            const seen = {
                rows: parts[0].students.map(({ row }) => row),
                tasks: parts.flatMap((part) => part.tasks.map((task) => [task.column, task.items])),
                grades: parts.map(({ grade }) => grade.column),
                unsure: parts.flatMap(({ unsure }) => unsure),
            };
            const real = {
                rows: truth.studentRows,
                tasks: tasks.map(({ column, items }) => [column, items]),
                grades: answers.gradeColumns,
                unsure: [],
            };
            return sameList(seen, real) ? [] : [{ seed, seen, real }];
        });
        expect(asked.length).toBeGreaterThan(5);
        expect(wrong).toEqual([]);
    });

    it("reads nearly all of them without having to ask", () => {
        const sure = results.filter(
            ({ found, mistakes, unsure }) =>
                found.parts.length > 0 && !mistakes.length && !unsure.size,
        );
        expect(sure.length).toBeGreaterThan(LAYOUTS * 0.85);
    });
});
