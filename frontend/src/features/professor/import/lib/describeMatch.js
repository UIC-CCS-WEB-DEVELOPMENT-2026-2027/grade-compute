// What an import found, in the words of its first screen
// (spec/roles/professor.md §12, "Check what was found"). Pure functions.
import { cellKey, plural } from "@/features/professor/lib/record";
import { formatList } from "@/lib/format";
import { joinCounts } from "./joinCounts";
import { describePath } from "./matchTasks";

const CHOSEN = new Set(["new", "used", "typed"]);

// Every task of the sheets that are imported, with its sheet's name.
const listTasks = (match) =>
    match.parts.flatMap(({ id, name, tasks = [] }) =>
        tasks.map((task) => ({ ...task, sheet: name, partId: id })),
    );

// The class's tasks that the record doesn't show (matchTasks' hidden), or "".
function describeHidden(parts) {
    const found = parts.filter(({ hidden }) => hidden?.length);
    if (!found.length) return "";
    const count = found.flatMap(({ hidden }) => hidden).length;
    const where = found.map(({ name, hidden }) => `${formatList(hidden)} in ${name}`).join("; ");
    return count === 1
        ? `Your class has a task under a criterion its rule no longer has: ${where}. It isn't shown or counted, and the import leaves it as it is.`
        : `Your class has ${count} tasks under criteria its rule no longer has: ${where}. They aren't shown or counted, and the import leaves them as they are.`;
}

// { summary, lists: [{ title, items: [{ key, text }] }], noPlace, empty, hidden }.
// noPlace: the names of the groups the rule has no place for. empty: the tasks
// without scores yet, ticked ones too.
export function describeTasks(match, added = []) {
    const tasks = listTasks(match);
    const inState = (state) => tasks.filter((task) => task.state === state);
    const renamed = tasks.filter(({ isRenamed }) => isRenamed);
    const describeRename = ({ title, path, name }) =>
        `${title}${path.length ? ` under ${describePath(path)}` : ""} → ${name}`;
    const hasSheets = match.parts.filter(({ tasks: found }) => found?.length).length > 1;
    const inSheet = (text, { sheet }) => (hasSheets ? `${text} (${sheet})` : text);
    const toItems = (list, describe) =>
        list.map((task) => ({ key: task.id, text: inSheet(describe(task), task) }));
    const waiting = inState("unclear");
    const left = inState("left");
    return {
        summary:
            joinCounts([
                [inState("existing").length, "already in your class"],
                [inState("new").length, "new"],
                [renamed.length, "renamed"],
                [waiting.length, waiting.length === 1 ? "needs your choice" : "need your choice"],
                [left.length, "left out"],
            ]) || "None to import",
        lists: [
            {
                title: "New",
                items: toItems(
                    inState("new"),
                    ({ name, leaf, maxScore }) =>
                        `${name}, ${describePath(leaf.path)}${maxScore ? `, ${maxScore} items` : ""}`,
                ),
            },
            {
                title: "Renamed, because your file uses a name more than once",
                items: toItems(
                    renamed.filter(({ isTaken }) => !isTaken),
                    describeRename,
                ),
            },
            {
                title: "Renamed, because a task that isn't shown has the name",
                items: toItems(
                    renamed.filter(({ isTaken }) => isTaken),
                    describeRename,
                ),
            },
            {
                title: "Already in your class",
                items: toItems(inState("existing"), ({ name }) => name),
            },
            { title: "Left out", items: toItems(left, ({ title }) => title) },
        ].filter(({ items }) => items.length),
        noPlace: [
            ...new Set(
                inState("noPlace").map((task) =>
                    inSheet(task.path.length ? describePath(task.path) : task.title, task),
                ),
            ),
        ],
        unclear: [
            ...new Set(
                match.conflicts
                    .filter(({ type, answer }) => type === "group" && !answer)
                    .map(({ title }) => title),
            ),
        ],
        empty: tasks
            .filter(({ id, state }) => state === "empty" || added.includes(id))
            .map((task) => ({ id: task.id, name: inSheet(task.title, task) })),
        hidden: describeHidden(match.parts),
    };
}

// { summary, lists, nameless }. nameless: "Rows 48 and 49 in Prelim have scores
// but no name.", or "".
export function describeStudents({ students, nameless }) {
    const inState = (state) => students.filter((student) => student.state === state);
    const [matched, notJoined, left] = ["matched", "notJoined", "left"].map(inState);
    const waiting = inState("unclear");
    const skipped = inState("skipped");
    const toItems = (list) => list.map(({ id, name }) => ({ key: id, text: name }));
    return {
        summary:
            joinCounts([
                [matched.length, "matched"],
                [notJoined.length, notJoined.length === 1 ? "hasn't joined" : "haven't joined"],
                [left.length, "no longer in this class"],
                [waiting.length, waiting.length === 1 ? "needs your choice" : "need your choice"],
                [skipped.length, "left out"],
            ]) || "None in your file",
        lists: [
            { title: "Haven't joined", items: toItems(notJoined) },
            { title: "No longer in this class", items: toItems(left) },
            { title: "Left out", items: toItems(skipped) },
            {
                title: "Matched",
                items: matched.map(({ id, name, entry }) => ({
                    key: id,
                    text: name === entry.name ? name : `${name} → ${entry.name}`,
                })),
            },
        ].filter(({ items }) => items.length),
        nameless: nameless
            .map(({ name, rows }) => {
                const one = rows.length === 1;
                return `${one ? "Row" : "Rows"} ${formatList(rows.map(String))} in ${name} ${one ? "has" : "have"} scores but no name.`;
            })
            .join(" "),
    };
}

// { summary, lists }: the scores that go in, by student.
export function describeScores(match, { roster }) {
    const count = (...states) => match.cells.filter(({ state }) => states.includes(state)).length;
    const taken = match.cells.filter(({ state }) => CHOSEN.has(state));
    const waiting = count("different", "unusable");
    const sheets = match.parts.filter(({ tasks }) => tasks?.length);
    const lists = sheets.map(({ id, name, tasks }) => {
        const names = new Map(tasks.map((task) => [task.id, task.name]));
        const byStudent = new Map();
        for (const { entryId, taskId, score } of taken) {
            if (!names.has(taskId)) continue;
            const scores = byStudent.get(entryId) ?? [];
            byStudent.set(entryId, [...scores, `${names.get(taskId)}: ${score}`]);
        }
        return {
            title: sheets.length > 1 ? `New scores in ${name}` : "New scores",
            items: roster
                .filter((entry) => byStudent.has(entry.id))
                .map((entry) => ({
                    key: `${id} ${entry.id}`,
                    text: `${entry.name}. ${byStudent.get(entry.id).join(", ")}`,
                })),
        };
    });
    return {
        summary:
            joinCounts([
                [taken.length, "new"],
                [count("same"), "the same as in your class"],
                [waiting, waiting === 1 ? "needs your choice" : "need your choice"],
                [count("kept", "left"), "not used"],
            ]) || "None to import",
        lists: lists.filter(({ items }) => items.length),
    };
}

// Whether the file has the attendance the class has, for its students and terms.
function hasSameMarks({ parts, students, attendance }, { sessions = [], savedMarks = {} }) {
    const { isOff, dates, marks } = attendance;
    const isSame =
        !isOff &&
        dates.every(({ state }) => state === "existing" || state === "blank") &&
        marks.every(({ state }) => state === "same");
    if (!isSame) return false;
    const saved = parts.flatMap(({ id, term }) =>
        sessions
            .filter((session) => session.term === term)
            .flatMap((session) =>
                students.filter(
                    ({ rows, entry }) => id in rows && cellKey(entry.id, session.id) in savedMarks,
                ),
            ),
    );
    return saved.length === marks.length;
}

// Whether the file has just what the class has, as one that was downloaded and not
// changed does. It hasn't when a sheet isn't imported, or when a score or a mark is
// only in the class. classData: matchFile's.
export function isSameAsClass(match, classData) {
    const { parts, students, nameless, cells } = match;
    const isSameTask = ({ state, maxScore, savedMaxScore }) =>
        state === "blank" || (state === "existing" && maxScore === savedMaxScore);
    const hasSame =
        parts.every(({ state, tasks = [] }) => state === "ready" && tasks.every(isSameTask)) &&
        students.every(({ state }) => state === "matched") &&
        cells.every(({ state }) => state === "same") &&
        !nameless.length;
    if (!hasSame) return false;
    const isSaved = (entry, { ref }) =>
        (classData.savedCells[cellKey(entry.id, ref)]?.saved ?? null) !== null;
    const saved = parts.flatMap(({ id, tasks }) =>
        students
            .filter(({ rows }) => id in rows)
            .flatMap(({ entry }) =>
                tasks.filter((task) => task.ref !== null && isSaved(entry, task)),
            ),
    );
    return saved.length === cells.length && hasSameMarks(match, classData);
}

// "10 conflicts need your choice: 2 students and 8 scores."
export function describeWaiting(waiting) {
    const count = (kind) => waiting.filter((conflict) => conflict.kind === kind).length;
    const words = {
        tasks: "task",
        students: "student",
        scores: "score",
        dates: "date",
        values: "attendance value",
        marks: "attendance mark",
    };
    const kinds = Object.entries(words)
        .filter(([kind]) => count(kind))
        .map(([kind, word]) => plural(count(kind), word));
    const needs = waiting.length === 1 ? "needs" : "need";
    return `${plural(waiting.length, "conflict")} ${needs} your choice: ${formatList(kinds)}.`;
}

// "This adds 540 scores and 3 new tasks, and changes 1 task." counts: buildImport's.
export function describeResult({ scores, newTasks, changedTasks, newSessions, marks }) {
    const added = [
        scores && plural(scores, "score"),
        newTasks && plural(newTasks, "new task"),
        newSessions && plural(newSessions, "date"),
        marks && plural(marks, "attendance mark"),
    ].filter(Boolean);
    const parts = [
        added.length && `adds ${formatList(added)}`,
        changedTasks && `changes the number of items of ${plural(changedTasks, "task")}`,
    ].filter(Boolean);
    return parts.length ? `This ${formatList(parts)}.` : "";
}
