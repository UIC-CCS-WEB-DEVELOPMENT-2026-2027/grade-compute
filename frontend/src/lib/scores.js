// Score-entry checks shared by Current Term Records and the sandbox drafts.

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
