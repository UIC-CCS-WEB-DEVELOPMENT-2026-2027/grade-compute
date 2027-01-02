// Importing class records laid out in ways nobody has seen before (owner,
// 2027-01-02): every score lands on its own student and task, each task in its
// own criterion, and what isn't clear is asked.
import { expect, test } from "vitest";
import { buildImport } from "@/features/professor/import/lib/buildImport";
import { matchFile } from "@/features/professor/import/lib/matchFile";
import { readRecords } from "@/features/professor/import/lib/readRecords";
import { cellKey } from "@/features/professor/lib/record";
import { buildRuleMath, createTree } from "@/lib/rules";
import { makeImportClass, saveImport } from "@/test/importClass";
import { makeRandomClassRecord } from "@/test/randomClassRecord";
import { makeWorkbook } from "@/test/workbook";

const LAYOUTS = 100;
const TERMS = ["prelim", "midterm", "finals"];

// The layout's own criteria, and its students the other way around, as they have
// their names in CompUGrade.
function makeClass({ parts, names }) {
    const criteria = [...new Set(parts.flatMap(({ groups }) => groups.map(({ name }) => name)))];
    return makeImportClass({
        rule: buildRuleMath(
            createTree(criteria.map((name) => ({ name, weight: 100 / criteria.length }))),
        ),
        students: names.map((name) => name.split(", ").reverse().join(" ")).reverse(),
    });
}

// What is wrong after the import: [] when every score is where it should be.
function importLayout(seed) {
    const { sheets, truth, options } = makeRandomClassRecord(seed);
    const records = readRecords(makeWorkbook(sheets));
    const { parts } = records[0];
    // Without these the professor shows where things are first.
    if (!parts.length || parts.some(({ unsure }) => unsure.length)) return null;

    const classData = makeClass(truth);
    const terms = Object.fromEntries(parts.map((_, index) => [`Record#${index}`, TERMS[index]]));
    const first = matchFile(records, classData, { terms, added: [], answers: {} });
    const mistakes = first.conflicts
        .filter(({ type }) => type !== "noItems" || options.items !== "none")
        .map(({ type, title }) => `asks ${type} ${title}`);
    const tasks = truth.parts.flatMap((part, index) =>
        part.groups.flatMap(({ name, columns }) =>
            columns.map((column) => ({
                column,
                group: name,
                term: TERMS[index],
                items: part.tasks.find((task) => task.column === column).items,
            })),
        ),
    );
    const answers = Object.fromEntries(
        first.conflicts.map(({ id }) => {
            const { items } = tasks.find(({ column }) => id.endsWith(`:${column}`)) ?? {};
            return [id, { action: "type", value: String(items) }];
        }),
    );
    const choices = { terms, added: [], answers };
    const match = matchFile(records, classData, choices);
    const saved = saveImport(classData, buildImport(match).edits);

    const nameOf = new Map(classData.leaves.map(({ id, name }) => [id, name]));
    const ready = match.parts.filter(({ state }) => state === "ready");
    const asksTerm = match.parts.some(({ state }) => state === "unclear");
    if (ready.length !== truth.parts.length || asksTerm) {
        mistakes.push(`parts ${match.parts.map(({ id, state }) => `${id} ${state}`)}`);
    }
    const columnOf = new Map(
        ready.flatMap((part) =>
            part.tasks.map(({ column, name, leaf }) => [
                `${part.term} ${leaf?.id} ${name}`,
                column,
            ]),
        ),
    );
    let count = 0;
    for (const task of saved.tasks) {
        const column = columnOf.get(`${task.term} ${task.criterionKey} ${task.title}`);
        const real = tasks.find((each) => each.column === column);
        if (real?.group !== nameOf.get(task.criterionKey)) mistakes.push(`group of ${task.title}`);
        if (real?.items !== task.maxScore) mistakes.push(`items of ${task.title}`);
        truth.names.forEach((name, index) => {
            const student = saved.roster.find(
                (entry) => entry.name === name.split(", ").reverse().join(" "),
            );
            const given = sheets[0].rows[truth.studentRows[index] - 1][column - 1] ?? undefined;
            const score = saved.scores[cellKey(student.id, task.id)];
            if (given !== score) mistakes.push(`${name}, ${task.title}: ${given}, not ${score}`);
            if (given !== undefined) count += 1;
        });
    }
    if (count !== Object.keys(saved.scores).length) mistakes.push("scores from nowhere");
    const again = buildImport(matchFile(records, saved, choices)).counts;
    if (again.scores || again.newTasks || again.changedTasks) mistakes.push("a second import");
    return mistakes;
}

test(`${LAYOUTS} layouts`, () => {
    const results = Array.from({ length: LAYOUTS }, (_, index) => [
        index + 1,
        importLayout(index + 1),
    ]);
    expect(results.filter(([, mistakes]) => mistakes?.length)).toEqual([]);
    // Most are read without being shown anything.
    expect(results.filter(([, mistakes]) => mistakes).length).toBeGreaterThan(LAYOUTS * 0.6);
});
