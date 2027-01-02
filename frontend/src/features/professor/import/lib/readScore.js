// A score as a class record file has it, before it is checked.

// { score: number }, { text } for anything that isn't a number, or null for an
// empty cell. A formula gives its saved result.
export function readScore(cell) {
    if (!cell || cell.value === null || cell.value === undefined) return null;
    const text = String(cell.value).trim();
    if (!text) return null;
    if (cell.isDate || typeof cell.value === "boolean") return { text };
    const isNumber = typeof cell.value === "number" || /^\d+(?:\.\d+)?$/.test(text);
    // A worked-out 8 can be 8.000000000000002.
    return isNumber ? { score: Number(Number(text).toFixed(6)) } : { text };
}

// The score in words: "7.5", "#REF!".
export const describeScore = ({ score, text }) => text ?? String(score);

export const isWholeScore = ({ score }, maxScore) =>
    Number.isInteger(score) && score >= 0 && score <= maxScore;
