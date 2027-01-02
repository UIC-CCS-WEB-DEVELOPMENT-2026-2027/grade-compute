// Turns a formula's text into a tree the calculator can work out
// (formulas.js). A node is one of:
//   { type: "value", value }                          3, "text", TRUE
//   { type: "range", sheet, top, left, bottom, right, isCell, fixedRow }
//                     sheet is null for the formula's own. A whole column has
//                     bottom Infinity, a whole row right Infinity
//   { type: "name", name }                            a range the file has named
//   { type: "call", name, parts }                     a part left out is null
//   { type: "operator", sign, left, right }
//   { type: "negative", value } and { type: "percent", value }
//   { type: "list", rows }                            {1,2;3,4}
import { columnNumber } from "./cells.js";
import { tokenize } from "./formulaTokens.js";
import { CellError, UnknownFormula } from "./formulaValues.js";

// From the loosest to the tightest.
const SIGNS = [["=", "<>", "<", ">", "<=", ">="], ["&"], ["+", "-"], ["*", "/"], ["^"]];
const MAX_LENGTH = 8192;
const cache = new Map();
const MAX_CACHED = 5000;

function readCellRange(text) {
    const places = text.split(":").map((part) => /(\$?)([A-Z]+)(\$?)(\d+)/.exec(part));
    const [from, to = from] = places;
    return {
        top: Math.min(Number(from[4]), Number(to[4])),
        left: Math.min(columnNumber(from[2]), columnNumber(to[2])),
        bottom: Math.max(Number(from[4]), Number(to[4])),
        right: Math.max(columnNumber(from[2]), columnNumber(to[2])),
        isCell: places.length === 1,
        fixedRow: Boolean(from[3] && to[3]),
    };
}

function readSheetName(text) {
    const name = text.slice(0, -1);
    return name.startsWith("'") ? name.slice(1, -1).replace(/''/g, "'") : name;
}

function parse(formula) {
    const tokens =
        formula.length > MAX_LENGTH
            ? null
            : tokenize(formula)?.filter((token) => token.type !== "space");
    if (!tokens?.length) throw new UnknownFormula();
    let at = 0;

    const isSign = (text) => tokens[at]?.type === "sign" && tokens[at].text === text;
    function expect(text) {
        if (!isSign(text)) throw new UnknownFormula();
        at += 1;
    }

    function readRange(sheet) {
        const token = tokens[at];
        at += 1;
        if (token?.type === "columns") {
            const [left, right] = token.text.replace(/\$/g, "").split(":").map(columnNumber);
            return {
                type: "range",
                sheet,
                top: 1,
                left: Math.min(left, right),
                bottom: Infinity,
                right: Math.max(left, right),
                isCell: false,
                fixedRow: true,
            };
        }
        if (token?.type === "rows") {
            const [top, bottom] = token.text.replace(/\$/g, "").split(":").map(Number);
            return {
                type: "range",
                sheet,
                top: Math.min(top, bottom),
                left: 1,
                bottom: Math.max(top, bottom),
                right: Infinity,
                isCell: false,
                fixedRow: token.text.startsWith("$"),
            };
        }
        if (token?.type !== "cell") throw new UnknownFormula();
        let text = token.text;
        if (isSign(":") && tokens[at + 1]?.type === "cell") {
            text += `:${tokens[at + 1].text}`;
            at += 2;
        }
        return { type: "range", sheet, ...readCellRange(text) };
    }

    function readCall(name) {
        expect("(");
        const parts = [];
        if (!isSign(")")) {
            do {
                const isLeftOut = isSign(",") || isSign(")");
                parts.push(isLeftOut ? null : readLevel(0));
            } while (isSign(",") && (at += 1));
        }
        expect(")");
        // Excel's mark for functions newer than the file format.
        return { type: "call", name: name.toUpperCase().replace(/^(_XLFN\.|_XLWS\.)+/, ""), parts };
    }

    function readList() {
        const rows = [[]];
        while (!isSign("}")) {
            const isNegative = isSign("-");
            if (isNegative) at += 1;
            const item = readOne();
            if (item.type !== "value") throw new UnknownFormula();
            rows.at(-1).push(isNegative ? -item.value : item.value);
            if (isSign(";")) rows.push([]);
            else if (!isSign(",")) break;
            at += 1;
        }
        expect("}");
        return { type: "list", rows };
    }

    function readOne() {
        const token = tokens[at];
        if (!token) throw new UnknownFormula();
        if (["cell", "columns", "rows"].includes(token.type)) return readRange(null);
        at += 1;
        if (token.type === "number") return { type: "value", value: Number(token.text) };
        if (token.type === "text") {
            return { type: "value", value: token.text.slice(1, -1).replace(/""/g, '"') };
        }
        if (token.type === "error") return { type: "value", value: new CellError(token.text) };
        if (token.type === "sheet") {
            const sheet = readSheetName(token.text);
            if (tokens[at]?.type === "name") {
                at += 1;
                return { type: "name", name: tokens[at - 1].text.toUpperCase() };
            }
            return readRange(sheet);
        }
        if (token.type === "function") return readCall(token.text);
        if (token.type === "name") {
            const name = token.text.toUpperCase();
            if (name === "TRUE" || name === "FALSE") {
                return { type: "value", value: name === "TRUE" };
            }
            return { type: "name", name };
        }
        if (token.text === "(") {
            const inside = readLevel(0);
            expect(")");
            return inside;
        }
        if (token.text === "{") return readList();
        throw new UnknownFormula();
    }

    function readSigned() {
        if (isSign("-")) {
            at += 1;
            return { type: "negative", value: readSigned() };
        }
        if (isSign("+")) {
            at += 1;
            return readSigned();
        }
        let node = readOne();
        while (isSign("%")) {
            at += 1;
            node = { type: "percent", value: node };
        }
        return node;
    }

    function readLevel(level) {
        if (level === SIGNS.length) return readSigned();
        let left = readLevel(level + 1);
        while (tokens[at]?.type === "sign" && SIGNS[level].includes(tokens[at].text)) {
            const sign = tokens[at].text;
            at += 1;
            left = { type: "operator", sign, left, right: readLevel(level + 1) };
        }
        return left;
    }

    const tree = readLevel(0);
    if (at !== tokens.length) throw new UnknownFormula();
    return tree;
}

// The tree of a formula, without its "=". The same formula gives the same tree.
export function parseFormula(formula) {
    const known = cache.get(formula);
    if (known) return known;
    const tree = parse(formula);
    if (cache.size >= MAX_CACHED) cache.clear();
    cache.set(formula, tree);
    return tree;
}

// Every range and name in a formula's tree, in order.
export function getReferences(node) {
    if (!node) return [];
    if (node.type === "range" || node.type === "name") return [node];
    if (node.type === "call") return node.parts.flatMap(getReferences);
    if (node.type === "operator") {
        return [...getReferences(node.left), ...getReferences(node.right)];
    }
    if (node.type === "negative" || node.type === "percent") return getReferences(node.value);
    return [];
}

// Calls visit with each part of a formula's tree, the whole one first.
export function walkFormula(node, visit) {
    if (!node) return;
    visit(node);
    if (node.type === "call") node.parts.forEach((part) => walkFormula(part, visit));
    else if (node.type === "operator") {
        walkFormula(node.left, visit);
        walkFormula(node.right, visit);
    } else if (node.type === "negative" || node.type === "percent") walkFormula(node.value, visit);
}
