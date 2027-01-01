// Writes an .xlsx file that opens in Excel and Google Sheets
// (spec/roles/professor.md §12, "Download as Excel"). readWorkbook.js reads one.
import { isFormulaText } from "../cellText.js";
import { cellKey, cellName, columnName } from "./cells.js";
import { writeZip } from "./writeZip.js";

// How a cell looks. format: [Excel's number for it, its code when it's our own].
const STYLES = {
    plain: {},
    title: { isBold: true },
    heading: { isBold: true, isCentred: true },
    oneDecimal: { format: [164, "0.0"] },
    whole: { format: [1] },
    weight: { format: [165, "0.00%"], isCentred: true },
    rate: { format: [166, "0.0%"] },
    day: { format: [167, "mmm d"], isBold: true, isCentred: true },
    atOrAbove: { format: [168, '0" at or above"'] },
    below: { format: [169, '0" below"'] },
};
const STYLE_NAMES = Object.keys(STYLES);

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const FORMATS = "http://schemas.openxmlformats.org";
const MAIN = `${FORMATS}/spreadsheetml/2006/main`;
const PARTS = `${FORMATS}/officeDocument/2006/relationships`;
const PACKAGE = `${FORMATS}/package/2006`;
const TYPES = "application/vnd.openxmlformats-officedocument.spreadsheetml";

// Characters XML can't hold at all.
// eslint-disable-next-line no-control-regex
const NOT_IN_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;

const escape = (text) =>
    String(text)
        .replace(NOT_IN_XML, "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

// Each style twice: the second time for a text that could be taken for a formula
// when someone edits its cell.
function writeStyles() {
    const own = Object.values(STYLES).flatMap(({ format }) => (format?.[1] ? [format] : []));
    const writeStyle = ({ format = [0], isBold, isCentred }, isText) =>
        `<xf numFmtId="${format[0]}" fontId="${isBold ? 1 : 0}" fillId="0" borderId="0" xfId="0"` +
        `${format[0] ? ' applyNumberFormat="1"' : ""}${isBold ? ' applyFont="1"' : ""}` +
        `${isText ? ' quotePrefix="1"' : ""}${
            isCentred
                ? ' applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
                : "/>"
        }`;
    const styles = [false, true].flatMap((isText) =>
        Object.values(STYLES).map((style) => writeStyle(style, isText)),
    );
    const font = '<sz val="11"/><name val="Calibri"/>';
    return (
        `${HEAD}<styleSheet xmlns="${MAIN}"><numFmts count="${own.length}">` +
        own
            .map(([id, code]) => `<numFmt numFmtId="${id}" formatCode="${escape(code)}"/>`)
            .join("") +
        `</numFmts><fonts count="2"><font>${font}</font><font><b/>${font}</font></fonts>` +
        '<fills count="2"><fill><patternFill patternType="none"/></fill>' +
        '<fill><patternFill patternType="gray125"/></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        `<cellXfs count="${styles.length}">${styles.join("")}</cellXfs>` +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
    );
}

// getTextId(text): its place in the file's list of texts.
function writeCell(row, column, { value, formula, style = "plain" }, getTextId) {
    const look =
        STYLE_NAMES.indexOf(style) +
        (typeof value === "string" && isFormulaText(value) ? STYLE_NAMES.length : 0);
    const start = `<c r="${cellName(row, column)}" s="${look}"`;
    const isNumber = typeof value === "number";
    if (formula) {
        const result = `<f>${escape(formula)}</f><v>${isNumber ? value : escape(value ?? "")}</v></c>`;
        return `${start}${isNumber ? "" : ' t="str"'}>${result}`;
    }
    if (value === null || value === undefined || value === "") return `${start}/>`;
    return isNumber
        ? `${start}><v>${value}</v></c>`
        : `${start} t="s"><v>${getTextId(value)}</v></c>`;
}

// The headings and names that stay in place when scrolling.
function writeFrozen({ row, column }) {
    const first = `${columnName(column + 1)}${row + 1}`;
    return (
        '<sheetViews><sheetView workbookViewId="0">' +
        `<pane xSplit="${column}" ySplit="${row}" topLeftCell="${first}" activePane="bottomRight" state="frozen"/>` +
        `<selection pane="bottomRight" activeCell="${first}" sqref="${first}"/></sheetView></sheetViews>`
    );
}

function writeSheet({ cells, merges, frozen, widths, lastRow, lastColumn }, getTextId) {
    const rows = [];
    for (let row = 1; row <= lastRow; row += 1) {
        let text = "";
        for (let column = 1; column <= lastColumn; column += 1) {
            const cell = cells.get(cellKey(row, column));
            if (cell) text += writeCell(row, column, cell, getTextId);
        }
        if (text) rows.push(`<row r="${row}">${text}</row>`);
    }
    const columns = Object.entries(widths).map(
        ([column, width]) =>
            `<col min="${column}" max="${column}" width="${width}" customWidth="1"/>`,
    );
    const merged = merges.map(
        ({ top, left, bottom, right }) =>
            `<mergeCell ref="${cellName(top, left)}:${cellName(bottom, right)}"/>`,
    );
    return (
        `${HEAD}<worksheet xmlns="${MAIN}">${frozen ? writeFrozen(frozen) : ""}` +
        `<sheetFormatPr defaultRowHeight="15"/>${columns.length ? `<cols>${columns.join("")}</cols>` : ""}` +
        `<sheetData>${rows.join("")}</sheetData>` +
        `${merged.length ? `<mergeCells count="${merged.length}">${merged.join("")}</mergeCells>` : ""}</worksheet>`
    );
}

// sheets, as readWorkbook.js has them, with how they look: [{ name, cells:
// Map("row:column" -> { value, formula, style }), merges: [{ top, left, bottom,
// right }], frozen: { row, column } (how many of each stay in place when
// scrolling, at least 1), or null, widths: { column: width }, lastRow, lastColumn
// }]. style is a key of STYLES. A cell with
// a formula also has the result to show before anything is calculated. savedAt:
// "2026-12-05T08:00:00Z". Returns the file's bytes.
export async function writeWorkbook(sheets, { savedAt }) {
    const texts = new Map();
    let textCount = 0;
    const getTextId = (text) => {
        textCount += 1;
        if (!texts.has(text)) texts.set(text, texts.size);
        return texts.get(text);
    };
    const written = sheets.map((sheet) => writeSheet(sheet, getTextId));
    const sheetName = (index) => `worksheets/sheet${index + 1}.xml`;
    const relation = (id, type, target) =>
        `<Relationship Id="rId${id}" Type="${type}" Target="${target}"/>`;
    const part = (name, type) => `<Override PartName="/${name}" ContentType="${type}"/>`;

    return writeZip([
        [
            "[Content_Types].xml",
            `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
                '<Default Extension="xml" ContentType="application/xml"/>' +
                part("xl/workbook.xml", `${TYPES}.sheet.main+xml`) +
                sheets
                    .map((_, index) => part(`xl/${sheetName(index)}`, `${TYPES}.worksheet+xml`))
                    .join("") +
                part("xl/styles.xml", `${TYPES}.styles+xml`) +
                part("xl/sharedStrings.xml", `${TYPES}.sharedStrings+xml`) +
                part(
                    "docProps/core.xml",
                    "application/vnd.openxmlformats-package.core-properties+xml",
                ) +
                "</Types>",
        ],
        [
            "_rels/.rels",
            `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">` +
                relation(1, `${PARTS}/officeDocument`, "xl/workbook.xml") +
                relation(
                    2,
                    `${PACKAGE}/relationships/metadata/core-properties`,
                    "docProps/core.xml",
                ) +
                "</Relationships>",
        ],
        [
            "docProps/core.xml",
            `${HEAD}<cp:coreProperties xmlns:cp="${PACKAGE}/metadata/core-properties" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
                ["created", "modified"]
                    .map(
                        (name) =>
                            `<dcterms:${name} xsi:type="dcterms:W3CDTF">${savedAt}</dcterms:${name}>`,
                    )
                    .join("") +
                "</cp:coreProperties>",
        ],
        [
            "xl/workbook.xml",
            `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${PARTS}"><sheets>${sheets
                .map(
                    ({ name }, index) =>
                        `<sheet name="${escape(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
                )
                .join("")}</sheets></workbook>`,
        ],
        [
            "xl/_rels/workbook.xml.rels",
            `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${sheets
                .map((_, index) => relation(index + 1, `${PARTS}/worksheet`, sheetName(index)))
                .join("")}` +
                relation(sheets.length + 1, `${PARTS}/styles`, "styles.xml") +
                relation(sheets.length + 2, `${PARTS}/sharedStrings`, "sharedStrings.xml") +
                "</Relationships>",
        ],
        ["xl/styles.xml", writeStyles()],
        [
            "xl/sharedStrings.xml",
            `${HEAD}<sst xmlns="${MAIN}" count="${textCount}" uniqueCount="${texts.size}">${[
                ...texts.keys(),
            ]
                .map((text) => `<si><t xml:space="preserve">${escape(text)}</t></si>`)
                .join("")}</sst>`,
        ],
        ...written.map((xml, index) => [`xl/${sheetName(index)}`, xml]),
    ]);
}
