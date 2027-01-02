// What a cell can hold besides a number, a text, true or false, and nothing,
// and how the calculator compares and converts them, as Excel and Google
// Sheets do.

// "#DIV/0!" and its kind: a result that passes through every formula after it.
export class CellError {
    constructor(code) {
        this.code = code;
    }
}

export const DIVIDED_BY_ZERO = new CellError("#DIV/0!");
export const WRONG_VALUE = new CellError("#VALUE!");
export const NOT_FOUND = new CellError("#N/A");
export const WRONG_PLACE = new CellError("#REF!");
export const WRONG_NUMBER = new CellError("#NUM!");

// A formula the calculator doesn't know. cell is where it is ("AT7"), and name
// the function it couldn't read, or null when it is something else.
export class UnknownFormula extends Error {
    constructor(name = null, cell = null) {
        super("A formula can't be worked out.");
        this.name = "UnknownFormula";
        this.functionName = name;
        this.cell = cell;
    }
}

// Several values at once: a range, or what a formula makes of one.
export class Values {
    constructor(rows) {
        this.rows = rows;
    }

    get flat() {
        return this.rows.flat();
    }
}

export function toNumberValue(value) {
    if (value instanceof CellError || typeof value === "number") return value;
    if (value === null) return 0;
    if (typeof value === "boolean") return value ? 1 : 0;
    const text = String(value).trim();
    const isPercent = text.endsWith("%");
    const number = Number(isPercent ? text.slice(0, -1) : text);
    if (text === "" || !Number.isFinite(number)) return WRONG_VALUE;
    return isPercent ? number / 100 : number;
}

export function toTextValue(value) {
    if (value === null) return "";
    if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
    return String(value);
}

export function toTruth(value) {
    if (value instanceof CellError || typeof value === "boolean") return value;
    if (value === null) return false;
    if (typeof value === "number") return value !== 0;
    if (/^(true|false)$/i.test(value.trim())) return /^true$/i.test(value.trim());
    return WRONG_VALUE;
}

// Numbers come before texts, and texts before true and false. Capitals don't
// count, and an empty cell is 0 beside a number and "" beside a text.
const order = (value) => (typeof value === "boolean" ? 2 : typeof value === "string" ? 1 : 0);

export function compareValues(first, second) {
    const fill = (value, other) =>
        value !== null
            ? value
            : typeof other === "string"
              ? ""
              : typeof other === "boolean"
                ? false
                : 0;
    const clean = (value) => (typeof value === "string" ? value.toLowerCase() : value);
    const a = clean(fill(first, second));
    const b = clean(fill(second, first));
    if (order(a) !== order(b)) return order(a) - order(b);
    if (a === b) return 0;
    return a < b ? -1 : 1;
}

// A number as Excel holds it, to 15 digits, so that 84.49999999999999 rounds
// the way its 84.5 does.
export function toFifteenDigits(number) {
    return Number.isFinite(number) ? Number(number.toPrecision(15)) : number;
}
