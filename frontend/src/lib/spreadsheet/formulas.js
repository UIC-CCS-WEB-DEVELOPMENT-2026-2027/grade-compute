// Works out a spreadsheet's formulas with values of our choosing, so a rule can
// be found by putting made-up scores through the file's own formulas
// (spec/roles/professor.md §12). It knows the functions in
// formulaFunctions.js and nothing else, and runs nothing from the file.
import { cellKey, cellName } from "./cells.js";
import { FUNCTIONS } from "./formulaFunctions.js";
import {
    CellError,
    compareValues,
    DIVIDED_BY_ZERO,
    toNumberValue,
    toTextValue,
    UnknownFormula,
    Values,
    WRONG_NUMBER,
    WRONG_PLACE,
    WRONG_VALUE,
} from "./formulaValues.js";
import { getReferences, parseFormula } from "./parseFormula.js";

// The most cells one range may hold once it is cut to the sheet's used part.
const MAX_RANGE_CELLS = 100_000;

// The most cells one calculator reads in ranges. A class record needs a small part of
// it; a file made to hold the browser up would need far more.
const MAX_CELLS_READ = 5_000_000;

// Google Sheets' and Excel's marks for a formula over a whole range.
const OVER_A_RANGE = new Set(["ARRAYFORMULA", "SINGLE"]);

function calculateSign(sign, left, right) {
    if (left instanceof CellError) return left;
    if (right instanceof CellError) return right;
    if (sign === "&") return toTextValue(left) + toTextValue(right);
    if (["=", "<>", "<", ">", "<=", ">="].includes(sign)) {
        const difference = compareValues(left, right);
        if (sign === "=") return difference === 0;
        if (sign === "<>") return difference !== 0;
        if (sign === "<") return difference < 0;
        if (sign === ">") return difference > 0;
        return sign === "<=" ? difference <= 0 : difference >= 0;
    }
    const a = toNumberValue(left);
    const b = toNumberValue(right);
    if (a instanceof CellError) return a;
    if (b instanceof CellError) return b;
    if (sign === "+") return a + b;
    if (sign === "-") return a - b;
    if (sign === "*") return a * b;
    if (sign === "/") return b === 0 ? DIVIDED_BY_ZERO : a / b;
    const power = a ** b;
    return Number.isFinite(power) ? power : WRONG_NUMBER;
}

// A sign between two ranges, or a range and one value, works on each pair.
function calculateEach(sign, left, right) {
    if (!(left instanceof Values) && !(right instanceof Values)) {
        return calculateSign(sign, left, right);
    }
    const a = left instanceof Values ? left.rows : [[left]];
    const b = right instanceof Values ? right.rows : [[right]];
    const rows = Math.max(a.length, b.length);
    const columns = Math.max(a[0]?.length ?? 0, b[0]?.length ?? 0);
    const pick = (list, row, column) => {
        const cells = list[list.length === 1 ? 0 : row];
        return cells?.[cells.length === 1 ? 0 : column] ?? null;
    };
    return new Values(
        Array.from({ length: rows }, (_, row) =>
            Array.from({ length: columns }, (__, column) =>
                calculateSign(sign, pick(a, row, column), pick(b, row, column)),
            ),
        ),
    );
}

// A calculator for one sheet. inputs are the keys (cellKey) of the cells whose
// values will be made up, with "Sheet!" before one on another sheet. A formula that doesn't rest on any of them keeps the
// result the file saved, so a function we don't know, elsewhere, does no harm.
//
// It returns:
//   calculate(row, column, values, replaced): the cell's result, with values a
//     Map of cellKey -> value for the inputs. replaced, when given, is a Map of
//     a part of a formula's tree -> the value to use for it
//   calculatePart(part, row, column, values): the same for a part of the
//     formula in that cell
//   restsOn(row, column): the input keys a cell rests on, as a Set
//   partRestsOn(part): the same for a part of one of this sheet's formulas
// It throws an UnknownFormula for a formula it can't work out.
export function createCalculator(workbook, sheet, inputs) {
    const sheets = new Map(workbook.sheets.map((item) => [item.name.toLowerCase(), item]));
    const inputKeys = new Set(inputs);
    const NO_INPUTS = new Set();
    const rested = new Map();
    let cellsRead = 0;

    function getSheet(name) {
        return name === null ? sheet : sheets.get(name.toLowerCase());
    }

    function getNamedRange(name) {
        const text = workbook.names.get(name);
        if (!text) throw new UnknownFormula(name);
        const node = parseFormula(text);
        if (node.type !== "range") throw new UnknownFormula(name);
        return node;
    }

    // A range's sheet and its corners, cut to the cells the sheet uses.
    function getArea(node, home) {
        const range = node.type === "name" ? getNamedRange(node.name) : node;
        const where = range.sheet === null ? home : getSheet(range.sheet);
        if (!where) return null;
        const area = {
            where,
            top: range.top,
            left: range.left,
            bottom: range.isCell ? range.bottom : Math.min(range.bottom, where.lastRow),
            right: range.isCell ? range.right : Math.min(range.right, where.lastColumn),
        };
        // A range past the used part still has its first cell, which is empty.
        area.bottom = Math.max(area.bottom, area.top);
        area.right = Math.max(area.right, area.left);
        const size = (area.bottom - area.top + 1) * (area.right - area.left + 1);
        if (size > MAX_RANGE_CELLS) throw new UnknownFormula();
        return area;
    }

    function inputsOfReferences(node, home) {
        const found = new Set();
        for (const reference of getReferences(node)) {
            let area;
            try {
                area = getArea(reference, home);
            } catch {
                // A name or range we can't read: calculating it says so.
                continue;
            }
            if (area) inputsOfArea(area).forEach((key) => found.add(key));
        }
        return found;
    }

    function inputsOfArea({ where, top, left, bottom, right }) {
        if (top === bottom && left === right) return inputsOf(where, top, left);
        const id = `${where.name}!${top}:${left}:${bottom}:${right}`;
        const known = rested.get(id);
        if (known) return known;
        const found = new Set();
        rested.set(id, found);
        for (let row = top; row <= bottom; row += 1) {
            for (let column = left; column <= right; column += 1) {
                inputsOf(where, row, column).forEach((key) => found.add(key));
            }
        }
        return found;
    }

    function inputsOf(where, row, column) {
        const key = cellKey(row, column);
        const id = `${where.name}!${key}`;
        const input = where === sheet ? key : id;
        if (inputKeys.has(input)) return new Set([input]);
        const cell = where.cells.get(key);
        if (!cell?.formula) return NO_INPUTS;
        const known = rested.get(id);
        if (known) return known;
        // A cell that leads back to itself stops here.
        rested.set(id, NO_INPUTS);
        let found = NO_INPUTS;
        try {
            found = inputsOfReferences(parseFormula(cell.formula), where);
        } catch (problem) {
            if (!(problem instanceof UnknownFormula)) throw problem;
        }
        rested.set(id, found);
        return found;
    }

    function run(row, column, values, replaced, part) {
        const results = new Map();
        const running = new Set();

        function readCell(where, atRow, atColumn) {
            const key = cellKey(atRow, atColumn);
            const id = `${where.name}!${key}`;
            const input = where === sheet ? key : id;
            if (values.has(input)) return values.get(input);
            const cell = where.cells.get(key);
            if (!cell) return null;
            const isLive = cell.formula && inputsOf(where, atRow, atColumn).size > 0;
            if (!isLive && cell.isError) return new CellError(cell.value);
            if (!cell.formula || (!isLive && cell.value !== null)) return cell.value;
            if (results.has(id)) return results.get(id);
            if (running.has(id)) return WRONG_PLACE;
            running.add(id);
            let result;
            try {
                const at = { where, row: atRow, column: atColumn };
                result = readPart(parseFormula(cell.formula), at);
                // A formula over a range fills the cells after its own.
                if (result instanceof Values) result = result.rows[0]?.[0] ?? null;
            } catch (problem) {
                if (problem instanceof UnknownFormula && !problem.cell) {
                    problem.cell = cellName(atRow, atColumn);
                }
                throw problem;
            }
            running.delete(id);
            results.set(id, result);
            return result;
        }

        function readArea(node, at) {
            const area = getArea(node, at.where);
            if (!area) return WRONG_PLACE;
            cellsRead += (area.bottom - area.top + 1) * (area.right - area.left + 1);
            if (cellsRead > MAX_CELLS_READ) throw new UnknownFormula();
            const rows = [];
            for (let atRow = area.top; atRow <= area.bottom; atRow += 1) {
                const cells = [];
                for (let atColumn = area.left; atColumn <= area.right; atColumn += 1) {
                    cells.push(readCell(area.where, atRow, atColumn));
                }
                rows.push(cells);
            }
            return new Values(rows);
        }

        function readPart(node, at) {
            if (replaced?.has(node)) return replaced.get(node);
            switch (node.type) {
                case "value":
                    return node.value;
                case "range":
                case "name": {
                    if (node.isCell) {
                        const where = node.sheet === null ? at.where : getSheet(node.sheet);
                        return where ? readCell(where, node.top, node.left) : WRONG_PLACE;
                    }
                    return readArea(node, at);
                }
                case "list":
                    return new Values(node.rows);
                case "negative":
                    return calculateEach("-", 0, readPart(node.value, at));
                case "percent":
                    return calculateEach("/", readPart(node.value, at), 100);
                case "operator":
                    return calculateEach(
                        node.sign,
                        readPart(node.left, at),
                        readPart(node.right, at),
                    );
                default: {
                    if (OVER_A_RANGE.has(node.name)) return readPart(node.parts[0], at);
                    const work = FUNCTIONS.get(node.name);
                    if (!work) throw new UnknownFormula(node.name);
                    const inside = node.name === "SUMPRODUCT" ? { ...at, isEach: true } : at;
                    return work(node.parts, {
                        one: (part) => (part ? readOne(part, inside) : null),
                        each: (part, make) => readEach(part, inside, make),
                        many: (part) => readMany(part, inside),
                        table: (part) => readTable(part, inside),
                    });
                }
            }
        }

        // One value. Where a formula has a whole range and needs one cell, it
        // takes the one in its own row or column, as Excel does.
        function readOne(node, at) {
            const value = readPart(node, at);
            if (!(value instanceof Values)) return value;
            const { rows } = value;
            if (rows.length === 1 && rows[0].length === 1) return rows[0][0];
            if (node.type === "range" && rows[0].length === 1) {
                return rows[at.row - node.top]?.[0] ?? WRONG_VALUE;
            }
            if (node.type === "range" && rows.length === 1) {
                return rows[0][at.column - node.left] ?? WRONG_VALUE;
            }
            // A formula over a whole range where one value belongs: better said
            // than guessed.
            throw new UnknownFormula();
        }

        // What make(value) gives for one value, or inside SUMPRODUCT, which works
        // out whole ranges, for each of them.
        function readEach(node, at, make) {
            if (!node) return make(null);
            const value = at.isEach ? readPart(node, at) : readOne(node, at);
            return value instanceof Values
                ? new Values(value.rows.map((row) => row.map(make)))
                : make(value);
        }

        function readMany(node, at) {
            if (!node) return [{ value: null, isTyped: true }];
            const value = readPart(node, at);
            if (value instanceof Values) {
                return value.flat.map((item) => ({ value: item, isTyped: false }));
            }
            return [{ value, isTyped: node.type !== "range" }];
        }

        function readTable(node, at) {
            const value = node ? readPart(node, at) : null;
            return value instanceof Values ? value.rows : [[value]];
        }

        try {
            return part
                ? readOne(part, { where: sheet, row, column })
                : readCell(sheet, row, column);
        } catch (problem) {
            if (problem instanceof UnknownFormula && !problem.cell) {
                problem.cell = cellName(row, column);
            }
            // Formulas nested too deep for the browser.
            if (problem instanceof RangeError) {
                throw new UnknownFormula(null, cellName(row, column));
            }
            throw problem;
        }
    }

    return {
        calculate: (row, column, values, replaced = null) =>
            run(row, column, values, replaced, null),
        calculatePart: (part, row, column, values) => run(row, column, values, null, part),
        restsOn: (row, column) => inputsOf(sheet, row, column),
        partRestsOn: (part) => inputsOfReferences(part, sheet),
    };
}
