// What an import puts in the class record: one set of edits, as if everything
// had been typed (spec/roles/professor.md §12). It is made in one pass, because
// the record's own editing functions copy everything for each score.
import { EMPTY_EDITS, cellKey } from "@/features/professor/lib/record";

// A save takes at most this many new and changed tasks (spec/api.md §5.7).
export const MAX_TASKS = 100;

const GOES_IN = new Set(["new", "used", "typed"]);

// match: matchFile's. isPreview: with the conflicts that still wait as the file
// has them, for the grade check before they are resolved. Returns:
//   edits   the record's (lib/record.js)
//   counts  { scores, newTasks, changedTasks }
//   terms   the keys of the terms it changes, in the sheets' order
export function buildImport(match, { isPreview = false } = {}) {
    const edits = { ...EMPTY_EDITS, tasks: {}, newTasks: [], scores: {} };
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
    return {
        edits,
        counts: { scores, newTasks: edits.newTasks.length, changedTasks },
        terms: match.parts.map(({ term }) => term).filter((term) => terms.has(term)),
    };
}
