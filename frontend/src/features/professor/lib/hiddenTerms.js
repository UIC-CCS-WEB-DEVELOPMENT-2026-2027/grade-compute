// Tasks with official scores in terms a class doesn't show (spec/roles/
// professor.md §8, T-JM-164). They count in no grade, so the professor is told
// before a change hides them and while they are hidden. schoolClass.scoredTasks:
// how many tasks of each term have an official score.
import { TERMS, getClassTermKeys, getClassTerms } from "@/lib/terms";

const countIn = (schoolClass, termKeys) =>
    termKeys.reduce((total, key) => total + (schoolClass.scoredTasks?.[key] ?? 0), 0);

const countTasks = (count) => (count === 1 ? "1 task with scores" : `${count} tasks with scores`);

// How many scored tasks the class hides now.
export function countHiddenTasks(schoolClass) {
    const shown = getClassTermKeys(schoolClass.gradingPeriods);
    return countIn(
        schoolClass,
        TERMS.map(({ key }) => key).filter((key) => !shown.includes(key)),
    );
}

// While tasks are hidden, on the Grading card and the Final grades tab, or "".
export function getHiddenNote(schoolClass) {
    const count = countHiddenTasks(schoolClass);
    if (count === 0) return "";
    return `${countTasks(count)} ${count === 1 ? "is hidden and doesn't" : "are hidden and don't"} count.`;
}

// The same before the grades are released, or "".
export function getReleaseWarning(schoolClass) {
    const count = countHiddenTasks(schoolClass);
    if (count === 0) return "";
    return `${countTasks(count)} ${count === 1 ? "is" : "are"} hidden and won't count.`;
}

// What a change to these grading periods would hide, or "" when it hides no
// scored task.
export function getHidingWarning(schoolClass, nextPeriods) {
    const next = getClassTermKeys(nextPeriods);
    const hiding = getClassTerms(schoolClass.gradingPeriods).filter(
        ({ key }) => !next.includes(key) && countIn(schoolClass, [key]) > 0,
    );
    const count = countIn(
        schoolClass,
        hiding.map(({ key }) => key),
    );
    if (count === 0) return "";
    const terms = hiding.map(({ label }) => label).join(" and ");
    return count === 1
        ? `1 task with scores is in ${terms}, which this class won't show any more. It won't count in the final grade. Nothing is deleted: switch back, and it shows and counts again.`
        : `${countTasks(count)} are in ${terms}, which this class won't show any more. They won't count in the final grade. Nothing is deleted: switch back, and they show and count again.`;
}
