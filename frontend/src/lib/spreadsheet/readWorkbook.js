// Reads an .xlsx file's sheets, in the browser only (spec/roles/professor.md
// §12). Nothing in the file is run: cells, formulas and saved results are read
// as text and numbers, and links, macros and pictures aren't opened at all.
//
// workbook = {
//   sheets: [sheet],
//   names: Map("SCALE" -> "'Grade tables'!$A$2:$B$9")   ranges the file has named
//   savedAt: "2026-12-05T08:00:00Z" | null              Google Sheets doesn't say
// }
// sheet = {
//   name, isHidden,
//   cells: Map("row:column" -> { value, formula, isDate, isError }),
//   merges: [{ top, left, bottom, right }],
//   lastRow, lastColumn     of its table: see findLast
// }
// value is a number, a text, true or false, or null. A date's is the day, as
// "2026-08-17".
import { cellKey, parseCellName, parseRange, serialToDate } from "./cells.js";
import { FileProblem } from "./fileProblem.js";
import { moveFormula } from "./formulaTokens.js";
import { scanXml } from "./xml.js";
import { openZip } from "./zip.js";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_UNPACKED_BYTES = 50 * 1024 * 1024;
const MAX_CELLS = 400_000;
const MAX_EMPTY_ROWS = 500;
const MAX_EMPTY_COLUMNS = 100;

const OLD_FILE_START = [0xd0, 0xcf, 0x11, 0xe0];
// The part every password-protected file has, as its directory spells it.
const LOCKED_PART = [..."EncryptedPackage"].flatMap((letter) => [letter.charCodeAt(0), 0]);

function startsWith(bytes, start, at = 0) {
    return start.every((byte, index) => bytes[at + index] === byte);
}

function includesBytes(bytes, part) {
    for (let at = bytes.indexOf(part[0]); at !== -1; at = bytes.indexOf(part[0], at + 1)) {
        if (startsWith(bytes, part, at)) return true;
    }
    return false;
}

// Excel writes a character XML can't hold as _x000D_.
function cleanText(text) {
    return text.replace(/_x([0-9A-F]{4})_/gi, (match, code) =>
        String.fromCharCode(parseInt(code, 16)),
    );
}

function readSharedTexts(xml) {
    const texts = [];
    let text = null;
    let isInText = false;
    let phonetic = 0;
    scanXml(xml, {
        open(name) {
            if (name === "si") text = "";
            else if (name === "rPh") phonetic += 1;
            else if (name === "t") isInText = true;
        },
        close(name) {
            if (name === "si") texts.push(cleanText(text));
            else if (name === "rPh") phonetic -= 1;
            else if (name === "t") isInText = false;
        },
        text(value) {
            if (isInText && !phonetic && text !== null) text += value;
        },
    });
    return texts;
}

// Whether each cell style shows its number as a date.
function readDateStyles(xml) {
    const formats = {};
    const styles = [];
    let isInCellStyles = false;
    scanXml(xml, {
        open(name, attributes) {
            if (name === "numFmt") formats[attributes.numFmtId] = attributes.formatCode;
            else if (name === "cellXfs") isInCellStyles = true;
            else if (name === "xf" && isInCellStyles) styles.push(Number(attributes.numFmtId));
        },
        close(name) {
            if (name === "cellXfs") isInCellStyles = false;
        },
    });
    return styles.map((id) => {
        if (id >= 14 && id <= 17) return true;
        if (id === 22) return true;
        // Colours, units in brackets, quoted words and escaped letters aren't a day.
        const code = (formats[id] ?? "").replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
        return /[dy]|m{3}/i.test(code) && !/general/i.test(code);
    });
}

function readValue(type, text, isDate, startsIn1904, sharedTexts) {
    if (type === "s") return sharedTexts[Number(text)] ?? null;
    if (type === "str" || type === "inlineStr" || type === "e") return cleanText(text);
    if (type === "b") return text === "1";
    if (type === "d") return text.slice(0, 10);
    if (text.trim() === "") return null;
    const number = Number(text);
    if (!Number.isFinite(number)) return null;
    return isDate ? (serialToDate(number, startsIn1904) ?? number) : number;
}

// The last row or column of a sheet's table. A cell typed by accident at the far
// end of the sheet isn't part of it.
function findLast(used, mostEmpty) {
    let last = 0;
    for (const place of [...used].sort((a, b) => a - b)) {
        if (last && place - last > mostEmpty) break;
        last = place;
    }
    return last;
}

function readSheet(xml, { dateStyles, startsIn1904, sharedTexts, countCell }) {
    const cells = new Map();
    const merges = [];
    const shared = new Map();
    const usedRows = new Set();
    const usedColumns = new Set();
    let row = 0;
    let column = 0;
    let cell = null;
    let part = null;

    function finishCell() {
        const isDate = cell.type === "n" && Boolean(dateStyles[cell.style]);
        let { formula } = cell;
        if (cell.formulaType === "shared") {
            if (formula) shared.set(cell.formulaId, { formula, row, column });
            else {
                const first = shared.get(cell.formulaId);
                formula = first
                    ? moveFormula(first.formula, row - first.row, column - first.column)
                    : null;
            }
        }
        const value = readValue(cell.type, cell.value, isDate, startsIn1904, sharedTexts);
        if (value !== null || formula) {
            countCell();
            cells.set(cellKey(row, column), {
                value,
                formula: formula || null,
                isDate: isDate && typeof value === "string",
                isError: cell.type === "e",
            });
            usedRows.add(row);
            usedColumns.add(column);
        }
        cell = null;
    }

    scanXml(xml, {
        open(name, attributes) {
            if (name === "row") {
                row = attributes.r ? Number(attributes.r) : row + 1;
                column = 0;
            } else if (name === "c") {
                column = parseCellName(attributes.r)?.column ?? column + 1;
                cell = {
                    type: attributes.t ?? "n",
                    style: Number(attributes.s ?? 0),
                    value: "",
                    formula: null,
                };
            } else if (!cell) {
                if (name === "mergeCell") {
                    const range = parseRange(attributes.ref);
                    if (range) merges.push(range);
                }
            } else if (name === "v" || name === "t") part = "value";
            else if (name === "f") {
                part = "formula";
                cell.formula = "";
                cell.formulaType = attributes.t;
                cell.formulaId = attributes.si;
            }
        },
        close(name) {
            if (name === "c" && cell) finishCell();
            else if (name === "v" || name === "t" || name === "f") part = null;
        },
        text(value) {
            if (cell && part) cell[part] += value;
        },
    });
    return {
        cells,
        merges,
        lastRow: findLast(usedRows, MAX_EMPTY_ROWS),
        lastColumn: findLast(usedColumns, MAX_EMPTY_COLUMNS),
    };
}

// The workbook in an .xlsx file's bytes. It throws a FileProblem when the file
// can't be read.
export async function readWorkbook(bytes) {
    if (bytes.length > MAX_FILE_BYTES) throw new FileProblem("big");
    if (startsWith(bytes, OLD_FILE_START)) {
        throw new FileProblem(includesBytes(bytes, LOCKED_PART) ? "locked" : "old");
    }

    const zip = openZip(bytes, MAX_UNPACKED_BYTES);
    const readText = async (name) =>
        zip.has(name) ? new TextDecoder().decode(await zip.read(name)) : "";

    const workbookXml = await readText("xl/workbook.xml");
    if (!workbookXml) throw new FileProblem("damaged");

    const targets = {};
    scanXml(await readText("xl/_rels/workbook.xml.rels"), {
        open(name, attributes) {
            if (name === "Relationship") targets[attributes.Id] = attributes.Target ?? "";
        },
    });

    const list = [];
    const names = new Map();
    let startsIn1904 = false;
    let definedName = null;
    scanXml(workbookXml, {
        open(name, attributes) {
            if (name === "sheet") {
                list.push({
                    name: attributes.name ?? "",
                    isHidden: (attributes.state ?? "visible") !== "visible",
                    target: targets[attributes["r:id"]] ?? "",
                });
            } else if (name === "workbookPr") {
                startsIn1904 = /^(1|true)$/.test(attributes.date1904 ?? "");
            } else if (name === "definedName") {
                definedName = (attributes.name ?? "").toUpperCase();
                if (!names.has(definedName)) names.set(definedName, "");
            }
        },
        close(name) {
            if (name === "definedName") definedName = null;
        },
        text(value) {
            if (definedName !== null) names.set(definedName, names.get(definedName) + value);
        },
    });

    let savedAt = null;
    let isSavedAt = false;
    scanXml(await readText("docProps/core.xml"), {
        open(name) {
            isSavedAt = name === "modified";
        },
        close() {
            isSavedAt = false;
        },
        text(value) {
            if (isSavedAt && !Number.isNaN(Date.parse(value))) savedAt = value.trim();
        },
    });

    let cellCount = 0;
    const shared = {
        sharedTexts: readSharedTexts(await readText("xl/sharedStrings.xml")),
        dateStyles: readDateStyles(await readText("xl/styles.xml")),
        startsIn1904,
        countCell() {
            cellCount += 1;
            if (cellCount > MAX_CELLS) throw new FileProblem("big");
        },
    };

    const sheets = [];
    for (const { name, isHidden, target } of list) {
        const path = target.startsWith("/") ? target.slice(1) : `xl/${target}`;
        // A chart's own sheet has no cells.
        if (!path.includes("worksheets/")) continue;
        sheets.push({ name, isHidden, ...readSheet(await readText(path), shared) });
    }
    if (!sheets.length) throw new FileProblem("damaged");
    return { sheets, names, savedAt };
}
