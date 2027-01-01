// What an import puts in the class record: one set of edits, as if everything
// had been typed (spec/roles/professor.md §12). It is made in one pass, because
// the record's own editing functions copy everything for each score.
import { EMPTY_EDITS, cellKey } from "@/features/professor/lib/record";

// A save takes at most this many new and changed tasks, and this many new sessions
// (spec/api.md §5.7).
export const MAX_TASKS = 100;
export const MAX_SESSIONS = 100;

const GOES_IN = new Set(["new", "used", "typed"]);
const LETTERS = { present: "P", late: "L", absent: "A" };

// match: matchFile's. isPreview: with the conflicts that still wait as the file
// has them, for the grade check before they are resolved. Returns:
//   edits   the record's (lib/record.js)
//   counts  { scores, newTasks, changedTasks, newSessions, marks }
//   terms   the keys of the terms it changes, in the sheets' order
export function buildImport(match, { isPreview = false } = {}) {
    const edits = {
        ...EMPTY_EDITS,
        tasks: {},
        newTasks: [],
        scores: {},
        newSessions: [],
        marks: {},
    };
    const refs = new Map();
    const terms = new Set();
    let changedTasks = 0;
    for (const { term, tasks = [] } of match.parts) {
        for (const task of tasks) {
            if (task.maxScore === null) continue;
            if (task.state === "new") {
                const key = `new-${edits.nextKey}`;
                edits.nextKey += 1;
                edits.newTasks.push({ key, term, criterionKey: task.leaf.id });
                edits.tasks[key] = { title: task.name, maxScore: String(task.maxScore) };
                refs.set(task.id, key);
                terms.add(term);
            } else if (task.state === "existing") {
                refs.set(task.id, task.ref);
                if (task.maxScore === task.savedMaxScore) continue;
                edits.tasks[task.ref] = { maxScore: String(task.maxScore) };
                changedTasks += 1;
                terms.add(term);
            }
        }
    }
    let scores = 0;
    for (const { term, taskId, entryId, score, state } of match.cells) {
        if (!GOES_IN.has(state) && !(isPreview && state === "different")) continue;
        edits.scores[cellKey(entryId, refs.get(taskId))] = String(score);
        scores += 1;
        terms.add(term);
    }
    const { dates, marks } = match.attendance;
    const going = marks.filter(({ state }) => GOES_IN.has(state));
    const withMarks = new Set(going.map(({ dateId }) => dateId));
    for (const { id, ref, term, heldOn } of dates.filter((date) => withMarks.has(date.id))) {
        refs.set(id, ref);
        terms.add(term);
        if (ref !== null) continue;
        const key = `session-${edits.nextKey}`;
        edits.nextKey += 1;
        edits.newSessions.push({ key, term, heldOn });
        refs.set(id, key);
    }
    for (const { dateId, entryId, status } of going) {
        edits.marks[cellKey(entryId, refs.get(dateId))] = LETTERS[status];
    }
    return {
        edits,
        counts: {
            scores,
            newTasks: edits.newTasks.length,
            changedTasks,
            newSessions: edits.newSessions.length,
            marks: going.length,
        },
        terms: match.parts.map(({ term }) => term).filter((term) => terms.has(term)),
    };
}
