// A File for the file fields in component tests: one from src/test/files/, or
// one made from rows of cells (as test/workbook.js takes them).
import { cellName } from "@/lib/spreadsheet/cells";
import { readTestFile } from "./readTestFile";
import { makeWorkbook } from "./workbook";
import { makeZip } from "./zip";

const escape = (text) =>
    String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// 1899-12-30 is day 0 in Excel.
const toSerial = (day) => Date.parse(`${day}T00:00:00Z`) / 86_400_000 + 25_569;

function writeCell(row, column, { value, formula, isDate }) {
    const place = `r="${cellName(row, column)}"${isDate ? ' s="1"' : ""}`;
    const made = formula ? `<f>${escape(formula)}</f>` : "";
    if (isDate) return `<c ${place}><v>${toSerial(value)}</v></c>`;
    if (typeof value === "number") return `<c ${place}>${made}<v>${value}</v></c>`;
    if (formula) return `<c ${place} t="str">${made}<v>${escape(value ?? "")}</v></c>`;
    return `<c ${place} t="inlineStr"><is><t>${escape(value)}</t></is></c>`;
}

function writeSheet({ cells, merges }) {
    const rows = new Map();
    for (const [key, cell] of cells) {
        const [row, column] = key.split(":").map(Number);
        rows.set(row, (rows.get(row) ?? "") + writeCell(row, column, cell));
    }
    const data = [...rows].map(([row, text]) => `<row r="${row}">${text}</row>`).join("");
    const merged = merges
        .map(
            ({ top, left, bottom, right }) =>
                `<mergeCell ref="${cellName(top, left)}:${cellName(bottom, right)}"/>`,
        )
        .join("");
    return `<worksheet><sheetData>${data}</sheetData>${merged && `<mergeCells>${merged}</mergeCells>`}</worksheet>`;
}

export function makeSpreadsheetFile(name, sheets) {
    const made = makeWorkbook(sheets).sheets;
    const files = {
        "xl/workbook.xml": `<workbook xmlns:r="r"><sheets>${made
            .map((sheet, index) => `<sheet name="${escape(sheet.name)}" r:id="rId${index + 1}"/>`)
            .join("")}</sheets></workbook>`,
        "xl/_rels/workbook.xml.rels": `<Relationships>${made
            .map(
                (_, index) =>
                    `<Relationship Id="rId${index + 1}" Target="worksheets/sheet${index + 1}.xml"/>`,
            )
            .join("")}</Relationships>`,
        "xl/styles.xml":
            '<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>',
    };
    made.forEach((sheet, index) => {
        files[`xl/worksheets/sheet${index + 1}.xml`] = writeSheet(sheet);
    });
    return new File([makeZip(files)], name);
}

export const openTestFile = (name) => new File([readTestFile(name)], name);
