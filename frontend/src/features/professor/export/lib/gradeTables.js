// The "Grade tables" sheet of a downloaded class record (spec/roles/professor.md
// §12, "Download as Excel"): the rule's conversion table, grade scale and
// descriptors, which the grades' formulas look in.
import { columnName } from "@/lib/spreadsheet/cells";
import { makeSheet } from "@/features/professor/export/lib/makeSheet";

const NAME = "Grade tables";
const FIRST_ROW = 4;
const EXPLANATION = "The tables these grades use. A grade takes the last row it reaches.";

// settings: getRuleSettings' answer. Returns { sheet (null when the rule has no
// tables), look, widths }: look[table](grade), for "conversion", "scale" and
// "descriptor", is the formula that looks a grade up, and widths[table] how wide a
// column of its values is. Both are there only for the tables the rule has.
export function buildGradeTables({ conversion, conversionTable, gradeScale, descriptors }) {
    const tables = [
        ["conversion", "Grade", conversion === "table" ? conversionTable : [], "grade"],
        ["scale", "Scale", gradeScale, "value"],
        ["descriptor", "Descriptor", descriptors, "label"],
    ].filter(([, , rows]) => rows.length);
    if (!tables.length) return { sheet: null, look: {}, widths: {} };

    const { sheet, put } = makeSheet(NAME);
    put(1, 1, { value: EXPLANATION, style: "title" });
    const look = {};
    const widths = {};
    tables.forEach(([key, heading, rows, field], index) => {
        // Two columns for each, with an empty one between.
        const from = index * 3 + 1;
        const to = from + 1;
        put(FIRST_ROW - 1, from, { value: "From", style: "heading" });
        put(FIRST_ROW - 1, to, { value: heading, style: "heading" });
        rows.forEach((row, at) => {
            put(FIRST_ROW + at, from, { value: row.min });
            put(FIRST_ROW + at, to, { value: row[field] });
        });
        const longest = Math.max(...rows.map((row) => String(row[field]).length));
        widths[key] = Math.max(12, longest + 2);
        sheet.widths[to] = widths[key];
        const area = (column) => {
            const letter = columnName(column);
            return `'${NAME}'!$${letter}$${FIRST_ROW}:$${letter}$${FIRST_ROW + rows.length - 1}`;
        };
        look[key] = (grade) => `LOOKUP(${grade},${area(from)},${area(to)})`;
    });
    return { sheet, look, widths };
}
