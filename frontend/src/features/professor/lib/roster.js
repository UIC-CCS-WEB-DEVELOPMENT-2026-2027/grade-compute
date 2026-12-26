// A class roster's official grades and missing tasks (spec/roles/professor.md
// §3, T-JM-66), from GET /api/classes/{id}/students. A student's missing
// tasks are the class's tasks, under the rule's criteria, with no official
// score for them yet. Pure functions; the grades come from lib/grades.js.
import { calculateOfficialFinalGrade, calculateOfficialGrade, toTaskList } from "@/lib/grades";
import { getRuleLeaves } from "@/lib/rules";
import { TERM_KEYS, TERM_LABELS, getClassTermKeys, getClassTerms } from "@/lib/terms";

// Every task of the class, in term, criterion and task order: { task, term,
// termLabel, criterionName }. schoolClass: with its rule and gradingPeriods.
// keepsAll: with the tasks that count nowhere now, in a term the class doesn't
// show or under a criterion the rule no longer has.
function classTasks(entry, { rule, gradingPeriods }, { keepsAll = false } = {}) {
    const leaves = getRuleLeaves(rule);
    const leafIds = new Set(leaves.map(({ id }) => id));
    const termKeys = keepsAll ? TERM_KEYS : getClassTermKeys(gradingPeriods);
    const getOldLeaves = (term) =>
        Object.keys(entry?.grades?.[term] ?? {})
            .filter((id) => !leafIds.has(id))
            .map((id) => ({ id, name: "No longer in the rule" }));
    const labels = Object.fromEntries(
        getClassTerms(gradingPeriods).map(({ key, label }) => [key, label]),
    );
    return termKeys.flatMap((term) =>
        (keepsAll ? [...leaves, ...getOldLeaves(term)] : leaves).flatMap((leaf) =>
            toTaskList(entry?.grades?.[term]?.[leaf.id]).map((task) => ({
                task,
                term,
                termLabel: labels[term] ?? TERM_LABELS[term],
                criterionName: leaf.name,
            })),
        ),
    );
}

const hasOfficialScore = (task) =>
    task.officialScore !== null && task.officialScore !== undefined && task.officialScore !== "";

// One student's tasks with no official score: { taskId, title, term,
// termLabel, criterionName }.
export function getMissingTasks(entry, schoolClass) {
    return classTasks(entry, schoolClass)
        .filter(({ task }) => !hasOfficialScore(task))
        .map(({ task, term, termLabel, criterionName }) => ({
            taskId: task.id,
            title: task.title,
            term,
            termLabel,
            criterionName,
        }));
}

// One student's official scores, those that no longer count too: { taskId, title,
// term, termLabel, criterionName, score, maxScore }.
export function getOfficialScores(entry, schoolClass) {
    return classTasks(entry, schoolClass, { keepsAll: true })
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
export function getRosterRow(entry, schoolClass) {
    const { rule, gradingPeriods } = schoolClass;
    return {
        terms: Object.fromEntries(
            getClassTermKeys(gradingPeriods).map((term) => [
                term,
                calculateOfficialGrade(entry, term, rule),
            ]),
        ),
        final: calculateOfficialFinalGrade(entry, rule, gradingPeriods),
        missing: getMissingTasks(entry, schoolClass),
    };
}

// The grades of a student who left the class or was removed: as getRosterRow's,
// but a task counts nowhere, not even as empty, when its score is above a maximum
// the professor lowered since (T-JM-175).
export function getFormerGrades(entry, schoolClass) {
    const grades = Object.fromEntries(
        Object.entries(entry.grades).map(([term, criteria]) => [
            term,
            Object.fromEntries(
                Object.entries(criteria).map(([id, tasks]) => [
                    id,
                    tasks.filter((task) => !(task.officialScore > task.maxScore)),
                ]),
            ),
        ]),
    );
    return getRosterRow({ ...entry, grades }, schoolClass);
}

// The class's missing tasks, task by task, with the names of the students who
// have no score for each. Tasks every student has a score for are left out.
export function getMissingByTask(roster, schoolClass) {
    const byTask = new Map();
    for (const entry of roster) {
        for (const missing of getMissingTasks(entry, schoolClass)) {
            if (!byTask.has(missing.taskId))
                byTask.set(missing.taskId, { ...missing, students: [] });
            byTask.get(missing.taskId).students.push(entry.name);
        }
    }
    const order = roster.length
        ? classTasks(roster[0], schoolClass).map(({ task }) => task.id)
        : [];
    return [...byTask.values()].sort((a, b) => order.indexOf(a.taskId) - order.indexOf(b.taskId));
}
