// The student's own tasks in a term their class doesn't show (T-JM-147,
// spec/roles/professor.md §6): Midterm or Finals, in a class with one grading
// period. They count nowhere, so Subject Detail asks where each one goes. Pure
// functions, with the tasks in the join preview's shape (lib/linkPreview.js).
import { toTaskList } from "@/lib/grades";
import { toNumber } from "@/lib/number";
import { getRuleLeaves } from "@/lib/rules";
import { TERM_KEYS } from "@/lib/terms";

// Every task of the subject in the terms that isIn picks, with its term.
function listTasks(enrolment, isIn) {
    return TERM_KEYS.filter(isIn).flatMap((term) =>
        Object.entries(enrolment.grades?.[term] ?? {}).flatMap(([criterionId, tasks]) =>
            toTaskList(tasks).map((task) => ({ ...task, term, criterionId })),
        ),
    );
}

// terms: the class's own (getClassTerms).
export function getHiddenTasks(enrolment, terms) {
    const known = new Set(getRuleLeaves(enrolment.rule).map((leaf) => leaf.id));
    return listTasks(enrolment, (key) => !terms.some((term) => term.key === key))
        .filter((task) => task.isCustomTask)
        .map((task) => ({
            id: task.id,
            term: task.term,
            title: task.title,
            score: toNumber(task.studentReportedScore),
            maxScore: task.maxScore,
            matchId: null,
            countsIfKept: known.has(task.criterionId),
        }));
}

// The professor's tasks that one of them can be: any the class shows with no
// score of the student's own, which pairing would replace.
export function getFreeTasks(enrolment, terms) {
    const names = new Map(getRuleLeaves(enrolment.rule).map((leaf) => [leaf.id, leaf.name]));
    return listTasks(enrolment, (key) => terms.some((term) => term.key === key))
        .filter((task) => !task.isCustomTask && toNumber(task.studentReportedScore) === null)
        .map((task) => ({
            id: task.id,
            term: task.term,
            title: task.title,
            criterionName: names.get(task.criterionId) ?? task.criterionId,
            maxScore: task.maxScore,
        }));
}
