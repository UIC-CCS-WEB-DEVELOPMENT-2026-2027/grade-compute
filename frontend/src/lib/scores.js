// Score checks shared by the score boxes, the sandbox drafts and the grades.
import { toNumber } from "./number.js";

// Checks typed score text against a task's maxScore (a number or text).
// ok is true when the text is empty (no score) or a valid score: a whole
// number from 0 to maxScore, with no more digits than maxScore has
// (maxScore 50 -> 2, 100 -> 3). The API checks the same (spec/api.md §5.4),
// and its message is "Enter a score between 0 and <maxScore>."
// A maxScore that is not a number only limits the digits, because
// comparisons with NaN are false.
// Also returns maxScore as a number, for the message.
export function validateScore(text, maxScore) {
    const max = Number(maxScore);
    const maxDigits = String(Math.trunc(max)).length;
    if (text === "") return { ok: true, maxScore: max };
    const invalid = !/^\d+$/.test(text) || text.length > maxDigits || Number(text) > max;
    return { ok: !invalid, maxScore: max };
}

// Whether the professor lowered a task's maximum below the student's own score
// (F8, T-JM-165). The score stays, but counts nowhere until the student
// changes it.
export function isAboveMaximum(task) {
    const score = toNumber(task?.studentReportedScore);
    const max = toNumber(task?.maxScore);
    return score !== null && max !== null && score > max;
}

// The student's own score on a task, as far as it counts, or null.
export function countedOwnScore(task) {
    return isAboveMaximum(task) ? null : toNumber(task?.studentReportedScore);
}

// What the student reads beside such a score.
export function describeAboveMaximum(task) {
    return `Your score is above the new maximum of ${task.maxScore}. Check it.`;
}
