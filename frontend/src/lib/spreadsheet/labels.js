// The words class records use. They only settle what the sheet's structure
// leaves open (findClassRecord.js), so a label that isn't here is no problem.

const NAMES =
    /^(?:(?:names?|list)\s+of\s+(?:the\s+)?(?:students?|learners?|pupils?|trainees?)|(?:students?|learners?|pupils?|trainees?)['’]?s?(?:\s+names?)?|(?:full\s+|complete\s+)?names?|class\s+list|pangalan(?:\s+ng\s+.+)?)(?:\s*\(.*\))?[\s:>]*$/i;
const LAST_NAME = /^(?:(?:last|family)\s*names?|surnames?|apelyido)[\s:]*$/i;
const FIRST_NAME = /^(?:first|given)\s*names?[\s:]*$/i;
const MIDDLE_NAME = /^(?:middle\s*(?:names?|initials?)|m\.?\s*i\.?)[\s:]*$/i;
const ITEMS =
    /\b(?:number|no\.?|#|total)\s*(?:of\s*)?items?\b|\bhighest\s+possible\b|\bperfect\s+scores?\b|\bmax(?:imum|\.)?\b|\btotal\s+(?:points?|scores?)\b|\bpossible\s+(?:points?|scores?)\b|^(?:hps|items|points|over|out\s+of)\b/i;
const GROUP_LINE = /^(?:males?|females?|boys?|girls?|men|women|lalaki|babae)[\s:]*$/i;
const FOOTER =
    /^(?:(?:class\s+)?(?:average|mean|total)|highest|lowest|passed|failed|passing|passers|pass\s+rate|no\.?\s+of|number\s+of|prepared|checked|noted|approved|submitted|legend|notes?|remarks|mps|standard\s+deviation|percentage|rate|attainment|signature|nothing\s+follows)\b/i;
const ATTENDANCE = /\battendance\b|\babsen(?:ces?|ts?)\b/i;
const NOT_A_DAY = /\b(?:no\.?|number|total|remarks?|count|status)\b/i;
const GRADE = /\b(?:grades?|ratings?|gwa|grado)\b|^(?:final\s+)?average$/i;
const COMPUTED =
    /^(?:(?:sub|grand|raw)?\s*totals?|sum|ps|ws|%|score\s*%|rank|remarks?|status|equivalent|equiv\.?|percentage(?:\s+score)?|weighted(?:\s+score)?|transmuted.*|initial.*|tentative.*|(?:.*\s)?(?:total|average|ave\.?|avg\.?|mean|%|rate|rating|grade|equivalent))$/i;
const TASK =
    /\b(?:quiz(?:zes)?|seat\s*works?|activit(?:y|ies)|act|assignments?|home\s*works?|hw|sw|exams?|examinations?|tests?|projects?|lab(?:oratory)?|exercises?|recitations?|tla|at|tasks?|outputs?|pt|ww|essays?|reports?|presentations?|participation|performance|summative|formative|case\s+stud(?:y|ies)|journals?|reflections?|papers?|midterms?|finals?|prelims?|scores?|q|lt|qa)\b/i;
// The lines over a table that say whose it is, not what its columns hold. The
// second list can also head a column, so those words need a colon.
const DETAILS =
    /^(?:region|division|district|school(?:\s+(?:name|id|year))?|teacher|professor|instructor|faculty|adviser|grade\s*(?:&|and)\s*section|semester|track|strand|a\.?\s*y\.?|s\.?\s*y\.?|academic\s+year|schedule|room)\s*(?::|$)/i;
const DETAILS_WITH_COLON =
    /^(?:section|subject(?:\s+(?:code|title|name))?|course(?:\s+(?:code|title|name|no\.?))?|class(?:\s+(?:code|schedule|section))?|program|year\s+level|time|date|units|term)\s*:/i;

const TERM_WORDS = [
    { pattern: /pre-?\s?lim(?:s|inary|inaries)?/, order: 1, name: "Prelim" },
    { pattern: /mid-?\s?terms?/, order: 2, name: "Midterm" },
    { pattern: /(?:semi|pre)-?\s?finals?/, order: 3, name: "Semi-final" },
    { pattern: /finals?/, order: 3, name: "Finals" },
];
const ORDINALS = {
    first: 1,
    second: 2,
    third: 3,
    fourth: 4,
    "1st": 1,
    "2nd": 2,
    "3rd": 3,
    "4th": 4,
};
const PERIOD = "(?:terms?|quarters?|gradings?|trimesters?|periods?)";

// A cell's words on one line, or "" for anything that isn't a text or number.
export function cleanText(value) {
    if (typeof value === "number") return String(value);
    return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

export const isNamesLabel = (text) => NAMES.test(text);
export const isLastNameLabel = (text) => LAST_NAME.test(text);
export const isFirstNameLabel = (text) => FIRST_NAME.test(text);
export const isMiddleNameLabel = (text) => MIDDLE_NAME.test(text);
export const isItemsLabel = (text) => ITEMS.test(text);
export const isGroupLine = (text) => GROUP_LINE.test(text);
export const isFooterLabel = (text) => FOOTER.test(text);
export const isAttendanceLabel = (text) => ATTENDANCE.test(text);
export const isNotADay = (text) => NOT_A_DAY.test(text);
export const isGradeLabel = (text) => GRADE.test(text);
export const isComputedLabel = (text) => COMPUTED.test(text);
export const isDetailLabel = (text) => DETAILS.test(text) || DETAILS_WITH_COLON.test(text);
// "Quiz 1", "AT.2", "3", "Exam": a heading a task would have.
export const isTaskLabel = (text) => TASK.test(text) || /\d\s*$/.test(text);

// Whether a cell could hold a person's name: letters, hardly any digits, and
// none of the words above.
export function isNameLike(text) {
    if (text.length > 80 || text.includes("@")) return false;
    if ((text.match(/\p{L}/gu) ?? []).length < 2 || (text.match(/\d/g) ?? []).length > 2) {
        return false;
    }
    return !(
        isNamesLabel(text) ||
        isLastNameLabel(text) ||
        isFirstNameLabel(text) ||
        isMiddleNameLabel(text) ||
        isItemsLabel(text) ||
        isGroupLine(text) ||
        isFooterLabel(text)
    );
}

// The term a sheet's name or a heading is about: { name, order } with order 1
// for the first, or null. isWhole: the text must be only that ("Midterm", not
// "Midterm Exam").
export function readTerm(text, { isWhole = false } = {}) {
    const clean = cleanText(text).toLowerCase().replace(/_/g, " ");
    const ends = isWhole
        ? { start: "^", end: `(?:\\s+(?:${PERIOD}|grades?|scores?))?$` }
        : { start: "(?<![a-z])", end: "(?![a-z])" };
    if (/finals?\s+(?:semestral\s+)?(?:grades?|ratings?|average)/.test(clean)) return null;
    const numbered = [
        new RegExp(
            `${ends.start}(${Object.keys(ORDINALS).join("|")})(?:\\s+${PERIOD})${isWhole ? "$" : "(?![a-z])"}`,
        ),
        new RegExp(`${ends.start}${PERIOD}\\s*(\\d)${isWhole ? "$" : "(?!\\d)"}`),
        new RegExp(`${ends.start}[qt](\\d)${isWhole ? "$" : "(?![\\da-z])"}`),
    ];
    for (const pattern of numbered) {
        const match = pattern.exec(clean);
        const order = match ? (ORDINALS[match[1]] ?? Number(match[1])) : 0;
        if (order >= 1 && order <= 4) return { name: `Term ${order}`, order };
    }
    for (const { pattern, order, name } of TERM_WORDS) {
        if (new RegExp(`${ends.start}(?:${pattern.source})${ends.end}`).test(clean)) {
            return { name, order };
        }
    }
    return null;
}

// Whether a heading names a day: "8/17", "2026-08-17", "Aug 17". Which day it is
// isn't worked out: nobody can tell 12/2 from 2/12. "0.07" is a weight.
export function isDayText(text) {
    return (
        /^\d{1,2}[/-]\d{1,2}$|^\d{1,4}([/.-])\d{1,2}\1\d{1,4}$/.test(text) ||
        /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d{1,2}(?:,?\s*\d{4})?$/i.test(
            text,
        ) ||
        /^\d{1,2}[\s-](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:[\s-]\d{2,4})?$/i.test(
            text,
        )
    );
}

// The percentage in a heading ("WRITTEN WORKS (40%)"), or null.
export function readPercent(text) {
    const match = /(\d{1,3}(?:\.\d+)?)\s*%/.exec(text);
    const percent = match ? Number(match[1]) : 0;
    return percent > 0 && percent <= 100 ? percent : null;
}

// A heading without its percentage, and not in capitals only: "WRITTEN WORKS
// (40%)" is "Written Works". Short words stay, so TLA and CO do.
export function cleanHeading(text) {
    const bare = text
        .replace(/[([]?\s*\d{1,3}(?:\.\d+)?\s*%\s*[)\]]?/g, " ")
        .replace(/\s+/g, " ")
        .replace(/^[\s:–—-]+|[\s:–—-]+$/g, "");
    if (!bare) return text.trim();
    if (bare !== bare.toUpperCase() || !/\p{L}{4}/u.test(bare)) return bare;
    return bare.replace(/\p{L}{4,}/gu, (word) => word[0] + word.slice(1).toLowerCase());
}

// The letters a task's name starts with: "AT" of "AT.2", "Quiz" of "Quiz 3".
export function getLetters(title) {
    return cleanText(title)
        .replace(/[\s.#:_-]*(?:\d+|[ivx]+)?[\s.)]*$/i, "")
        .trim();
}

// The highest score in a task's own name: "Quiz 1 (20 pts)", "Quiz 1 /20". It
// gives { title, items }, or null.
export function readItemsInTitle(text) {
    const match =
        /\((?:out of |over |\/)?(\d+)\s*(?:pts?\.?|points?|items?)?\)\s*$/i.exec(text) ??
        /\/\s*(\d+)\s*$/.exec(text) ??
        /[\s-](\d+)\s*(?:pts?\.?|points?|items)\s*$/i.exec(text);
    return match && Number(match[1]) > 0
        ? { items: Number(match[1]), title: cleanHeading(text.slice(0, match.index)) }
        : null;
}
