// The formulas of a downloaded class record's grades (spec/roles/professor.md
// §12), each giving what lib/grades.js gives. Only functions that Excel and
// Google Sheets share are used. A grade is rounded to 9 decimals, as cleanGrade
// does, before anything is compared with it or looked up.

// The longest formula Excel takes is 8,192 characters.
export const MAX_FORMULA = 8000;

const clean = (formula) => `ROUND(${formula},9)`;
const unless = (isEmpty, formula) => `IF(${isEmpty},"",${formula})`;

// A share of the highest score as a percentage, lifted by the rule's linear base.
function toPercent(share, { conversion, conversionBase }) {
    const base = conversion === "linear" ? (conversionBase ?? 0) : 0;
    return base ? `${share}*${100 - base}+${base}` : `${share}*100`;
}

// One task's percentage. score, items: their cells.
export function getTaskFormula({ score, items }, settings) {
    return settings.emptyTasks === "zero"
        ? toPercent(`N(${score})/${items}`, settings)
        : `IF(ISNUMBER(${score}),${toPercent(`${score}/${items}`, settings)},"")`;
}

// A deepest criterion's grade. scores, items, percents: its tasks' cells, as ranges.
export function getCriterionFormula({ scores, items, percents }, settings) {
    if (!settings.componentTotals) {
        return unless(`COUNT(${percents})=0`, clean(`AVERAGE(${percents})`));
    }
    if (settings.emptyTasks === "zero") {
        return clean(toPercent(`SUM(${scores})/SUM(${items})`, settings));
    }
    const counted = `SUMPRODUCT(ISNUMBER(${scores})*${items})`;
    return unless(`COUNT(${scores})=0`, clean(toPercent(`SUM(${scores})/${counted}`, settings)));
}

// The grade of some deepest criteria together, over those that have one. parts:
// [{ grade, weight }], their cells. finish(grade): what the term grade still
// goes through.
export function getWeightedFormula(parts, finish = (grade) => grade) {
    const sum = (each) =>
        parts
            .map(({ grade, weight }) => `IF(ISNUMBER(${grade}),${each(grade, weight)},0)`)
            .join("+");
    const total = sum((grade, weight) => `${grade}*${weight}`);
    const weights = sum((grade, weight) => weight);
    return unless(
        `COUNT(${parts.map(({ grade }) => grade).join(",")})=0`,
        finish(clean(`(${total})/(${weights})`)),
    );
}

// What the rule's settings do to a term's grade: its conversion table, then
// rounding. look: buildGradeTables'.
export function getTermFinish({ rounding }, look) {
    return (grade) => {
        const converted = look.conversion ? look.conversion(grade) : grade;
        return rounding === "whole" ? `ROUND(${converted},0)` : converted;
    };
}

// The final grade: the mean of the terms'. terms: their cells, as a range.
export function getFinalFormula(terms, { rounding }) {
    const mean = clean(`AVERAGE(${terms})`);
    return unless(`COUNT(${terms})=0`, rounding === "whole" ? `ROUND(${mean},0)` : mean);
}

// A grade's value on the rule's scale, or its descriptor. look: one of
// buildGradeTables'.
export const getLookFormula = (grade, look) => unless(`${grade}=""`, look(grade));

// Who passed: the rows under the students. grades: their cells, as a range.
// mark: the lowest grade that passes.
export const getPassedFormula = (grades, mark) => `COUNTIF(${grades},">="&${mark})`;
export const getFailedFormula = (grades, passed) => `COUNT(${grades})-${passed}`;
export const getRateFormula = (passed, failed) =>
    unless(`${passed}+${failed}=0`, `ROUND(${passed}/(${passed}+${failed}),3)`);
// A course outcome's. rate: its cell.
export function getAttainedFormula(rate, { label, target }) {
    const say = (words) => `"${`${label}: ${words}`.replace(/"/g, '""')}"`;
    return unless(
        `${rate}=""`,
        `IF(ROUND(${rate}*100,1)>=${target},${say("Attained")},${say("Not attained")})`,
    );
}

// A student's absences over a term's sessions, and the status they give.
export const getAbsencesFormula = (marks) => clean(`SUM(${marks})`);
export const getStatusFormula = (absences, { consultAfter, dropAfter }) =>
    `IF(${absences}>${dropAfter},"Drop",IF(${absences}>${consultAfter},"Consult","Active"))`;
