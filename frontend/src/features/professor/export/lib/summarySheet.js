// The Summary sheet of a downloaded class record (spec/roles/professor.md §12):
// each term's grade, read from its own sheet, and the final grade.
import { getFinalFormula, getLookFormula } from "@/features/professor/export/lib/gradeFormulas";
import { getNamesWidth, makeSheet } from "@/features/professor/export/lib/makeSheet";
import { getSummaryRow } from "@/features/professor/lib/record";
import { getRuleSettings } from "@/lib/ruleSettings";
import { cellName } from "@/lib/spreadsheet/cells";

const HEADINGS = 2;

// terms: [{ key, label, gradeColumn, firstRow }], the last two from
// buildTermSheet. The rest is as there.
export function buildSummarySheet({ title, terms, rule, people, gradingPeriods, look, widths }) {
    const settings = getRuleSettings(rule);
    const style = settings.rounding === "whole" ? "whole" : "oneDecimal";
    const { sheet, put } = makeSheet("Summary");
    const final = terms.length + 2;
    const extras = [
        ["scale", "Scale"],
        ["descriptor", "Descriptor"],
    ].filter(([key]) => look[key]);

    put(1, 1, { value: title, style: "title" });
    put(HEADINGS, 1, { value: "Name of students", style: "title" });
    [
        ...terms.map(({ label }) => `${label} grade`),
        "Final grade",
        ...extras.map(([, label]) => label),
    ].forEach((value, index) => {
        put(HEADINGS, index + 2, { value, style: "heading" });
        sheet.widths[index + 2] = Math.max(12, value.length + 2);
    });
    extras.forEach(([key], at) => {
        sheet.widths[final + 1 + at] = widths[key];
    });
    people.forEach(({ student, entry }, index) => {
        const row = HEADINGS + 1 + index;
        const summary = getSummaryRow(entry, rule, gradingPeriods, []);
        put(row, 1, { value: student.name });
        terms.forEach(({ key, label, gradeColumn, firstRow }, at) => {
            const grade = `'${label}'!${cellName(firstRow + index, gradeColumn)}`;
            put(row, at + 2, {
                value: summary.terms[key].grade ?? "",
                style,
                // A cell with nothing in it would read as 0.
                formula: `IF(ISNUMBER(${grade}),${grade},"")`,
            });
        });
        put(row, final, {
            value: summary.final.grade ?? "",
            style,
            formula: getFinalFormula(`${cellName(row, 2)}:${cellName(row, final - 1)}`, settings),
        });
        extras.forEach(([key], at) =>
            put(row, final + 1 + at, {
                value: summary.final[key] ?? "",
                formula: getLookFormula(cellName(row, final), look[key]),
            }),
        );
    });
    sheet.widths[1] = getNamesWidth(people);
    sheet.frozen = { row: HEADINGS, column: 1 };
    return sheet;
}
