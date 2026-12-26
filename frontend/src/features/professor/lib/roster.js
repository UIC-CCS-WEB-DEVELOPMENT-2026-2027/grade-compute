// A class roster's official grades and missing tasks (spec/roles/professor.md
// §3, T-JM-66), from GET /api/classes/{id}/students. A student's missing
// tasks are the class's tasks, under the rule's criteria, with no official
// score for them yet. Pure functions; the grades come from lib/grades.js.
import { calculateOfficialFinalGrade, calculateOfficialGrade, toTaskList } from "@/lib/grades";
import { getRuleLeaves } from "@/lib/rules";
import { TERM_KEYS, getTermLabel } from "@/lib/terms";

// Every task of the class, in term, criterion and task order:
// { task, term, termLabel, criterionName }.
function classTasks(entry, rule) {
    const leaves = getRuleLeaves(rule);
    return TERM_KEYS.flatMap((term) =>
        leaves.flatMap((leaf) =>
            toTaskList(entry?.grades?.[term]?.[leaf.id]).map((task) => ({
                task,
                term,
                termLabel: getTermLabel(term),
                criterionName: leaf.name,
            })),
        ),
    );
}

const hasOfficialScore = (task) =>
    task.officialScore !== null && task.officialScore !== undefined && task.officialScore !== "";

// One student's tasks with no official score: { taskId, title, term,
// termLabel, criterionName }.
export function getMissingTasks(entry, rule) {
    return classTasks(entry, rule)
        .filter(({ task }) => !hasOfficialScore(task))
        .map(({ task, term, termLabel, criterionName }) => ({
            taskId: task.id,
            title: task.title,
            term,
            termLabel,
            criterionName,
        }));
}

// One student's official scores: { taskId, title, term, termLabel,
// criterionName, score, maxScore }.
export function getOfficialScores(entry, rule) {
    return classTasks(entry, rule)
        .filter(({ task }) => hasOfficialScore(task))
        .map(({ task, term, termLabel, criterionName }) => ({
            taskId: task.id,
            title: task.title,
            term,
            termLabel,
            criterionName,
            score: task.officialScore,
            maxScore: task.maxScore,
        }));
}

// One roster row: each term's official grade, the final grade, and the
// missing tasks.
export function getRosterRow(entry, rule) {
    return {
        terms: Object.fromEntries(
            TERM_KEYS.map((term) => [term, calculateOfficialGrade(entry, term, rule)]),
        ),
        final: calculateOfficialFinalGrade(entry, rule),
        missing: getMissingTasks(entry, rule),
    };
}

// The class's missing tasks, task by task, with the names of the students who
// have no score for each. Tasks every student has a score for are left out.
export function getMissingByTask(roster, rule) {
    const byTask = new Map();
    for (const entry of roster) {
        for (const missing of getMissingTasks(entry, rule)) {
            if (!byTask.has(missing.taskId))
                byTask.set(missing.taskId, { ...missing, students: [] });
            byTask.get(missing.taskId).students.push(entry.name);
        }
    }
    const order = roster.length ? classTasks(roster[0], rule).map(({ task }) => task.id) : [];
    return [...byTask.values()].sort((a, b) => order.indexOf(a.taskId) - order.indexOf(b.taskId));
}
