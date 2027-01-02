// The functions the calculator knows: the ones gradebooks use, and the ones in
// the files CompUGrade makes. Each takes its parts and the calculator's four
// ways to read one:
//   one(part)    a single value
//   each(part, make)  what make(value) gives for that value, or inside SUMPRODUCT,
//                which works out whole ranges, for every value in it
//   many(part)   every value in it, as [{ value, isTyped }]. isTyped: written in
//                the formula itself, where "5" counts as 5; in a cell it doesn't
//   table(part)  rows of values
import {
    CellError,
    compareValues,
    DIVIDED_BY_ZERO,
    NOT_FOUND,
    toFifteenDigits,
    toNumberValue,
    toTextValue,
    toTruth,
    WRONG_NUMBER,
    WRONG_PLACE,
    WRONG_VALUE,
} from "./formulaValues.js";

const isError = (value) => value instanceof CellError;

// The numbers in some parts, or the first error among them.
function numbersIn(parts, { many }) {
    const numbers = [];
    for (const part of parts) {
        for (const { value, isTyped } of many(part)) {
            if (isError(value)) return value;
            if (typeof value === "number") numbers.push(value);
            else if (isTyped && value !== null) {
                const number = toNumberValue(value);
                if (isError(number)) return number;
                numbers.push(number);
            }
        }
    }
    return numbers;
}

const withNumbers = (work) => (parts, read) => {
    const numbers = numbersIn(parts, read);
    return isError(numbers) ? numbers : work(numbers);
};

// A function of plain numbers: numeric(2) needs two and gets them as numbers.
const numeric =
    (work, ...defaults) =>
    (parts, { one }) => {
        const count = Math.max(parts.length, defaults.length);
        const numbers = [];
        for (let index = 0; index < count; index += 1) {
            const isGiven = parts[index] !== undefined && parts[index] !== null;
            const number = isGiven ? toNumberValue(one(parts[index])) : (defaults[index] ?? 0);
            if (isError(number)) return number;
            numbers.push(number);
        }
        return work(...numbers);
    };

const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

// Rounds to some digits, as Excel does: on the number's first 15 digits.
function roundTo(number, digits, round) {
    const scale = 10 ** Math.trunc(digits);
    const scaled = toFifteenDigits(number * scale);
    return (Math.sign(scaled) * round(Math.abs(scaled))) / scale;
}

function roundToStep(number, step, round) {
    if (step === 0) return 0;
    return toFifteenDigits(round(toFifteenDigits(number / step)) * step);
}

// A test such as ">=75", "Passed" or "A*", as COUNTIF and its kind take.
function makeTest(rule) {
    if (isError(rule)) return () => false;
    const [, sign, wanted] = /^(<>|<=|>=|=|<|>)?([\s\S]*)$/.exec(toTextValue(rule));
    const number = wanted.trim() === "" ? null : Number(wanted);
    if (number !== null && Number.isFinite(number)) {
        return (value) => {
            if (typeof value !== "number") return sign === "<>";
            const difference = compareValues(value, number);
            if (sign === "<") return difference < 0;
            if (sign === ">") return difference > 0;
            if (sign === "<=") return difference <= 0;
            if (sign === ">=") return difference >= 0;
            return sign === "<>" ? difference !== 0 : difference === 0;
        };
    }
    if (sign === "<" || sign === ">" || sign === "<=" || sign === ">=") {
        return (value) => {
            if (typeof value !== "string") return false;
            const difference = compareValues(value, wanted);
            if (sign[0] === "<") return difference < 0 || (sign === "<=" && difference === 0);
            return difference > 0 || (sign === ">=" && difference === 0);
        };
    }
    const pattern = new RegExp(
        `^${wanted
            .replace(/[.+^${}()|[\]\\]/g, "\\$&")
            .replace(/\*+/g, "[\\s\\S]*")
            .replace(/\?/g, "[\\s\\S]")}$`,
        "i",
    );
    const matches = (value) => !isError(value) && pattern.test(toTextValue(value));
    return sign === "<>" ? (value) => !matches(value) : matches;
}

// The places where every test holds: pairs are [range, test, range, test, …].
function placesWhere(pairs, { one, many }) {
    let places = null;
    for (let index = 0; index < pairs.length; index += 2) {
        const passes = makeTest(one(pairs[index + 1]));
        const found = many(pairs[index]).map(({ value }) => passes(value));
        places = places ? places.map((isIn, at) => isIn && Boolean(found[at])) : found;
    }
    return places ?? [];
}

function numbersWhere(places, part, { many }) {
    const values = many(part);
    const numbers = [];
    for (let index = 0; index < places.length; index += 1) {
        const value = places[index] ? values[index]?.value : null;
        if (isError(value)) return value;
        if (typeof value === "number") numbers.push(value);
    }
    return numbers;
}

const average = (numbers) => (numbers.length ? sum(numbers) / numbers.length : DIVIDED_BY_ZERO);

function whereFunction(work, readParts) {
    return (parts, read) => {
        const { pairs, target } = readParts(parts);
        const numbers = numbersWhere(placesWhere(pairs, read), target, read);
        return isError(numbers) ? numbers : work(numbers);
    };
}
const oneTest = ([range, test, target]) => ({ pairs: [range, test], target: target ?? range });
const manyTests = ([target, ...pairs]) => ({ pairs, target });

// Where a value is in a list, from 0, or -1. kind 0: the same value. 1: the last
// one not above it, in a list that goes up. -1: the last one not below it, in a
// list that goes down.
function findIn(list, wanted, kind) {
    const isSameKind = (value) => value !== null && typeof value === typeof wanted;
    if (kind === 0) {
        if (typeof wanted === "string" && /[*?]/.test(wanted)) {
            const passes = makeTest(wanted);
            return list.findIndex((value) => typeof value === "string" && passes(value));
        }
        return list.findIndex((value) => isSameKind(value) && compareValues(value, wanted) === 0);
    }
    let found = -1;
    for (let index = 0; index < list.length; index += 1) {
        if (!isSameKind(list[index])) continue;
        const difference = compareValues(list[index], wanted) * kind;
        if (difference > 0) break;
        found = index;
    }
    return found;
}

const flip = (rows) => (rows[0] ?? []).map((_, column) => rows.map((row) => row[column]));

function lookUp(isAcross) {
    return ([wantedPart, tablePart, placePart, isNearPart], { one, table }) => {
        const wanted = one(wantedPart);
        const place = toNumberValue(one(placePart));
        const isNear = isNearPart === undefined ? true : toTruth(isNearPart ? one(isNearPart) : 0);
        for (const value of [wanted, place, isNear]) if (isError(value)) return value;
        const rows = isAcross ? flip(table(tablePart)) : table(tablePart);
        const keys = rows.map((row) => row[0] ?? null);
        const at = findIn(keys, wanted ?? 0, isNear ? 1 : 0);
        if (at === -1) return NOT_FOUND;
        const found = rows[at][Math.trunc(place) - 1];
        return found === undefined ? WRONG_PLACE : found;
    };
}

function isAnd(parts, { many }, isDone) {
    for (const part of parts) {
        for (const { value, isTyped } of many(part)) {
            if (value === null || (typeof value === "string" && !isTyped)) continue;
            const truth = toTruth(value);
            if (isError(truth) || isDone(truth)) return truth;
        }
    }
    return null;
}

const text =
    (work) =>
    (parts, { one }) => {
        const values = parts.map((part) => (part ? one(part) : null));
        return values.find(isError) ?? work(...values.map(toTextValue));
    };

const byKind =
    (test) =>
    ([part], { each }) =>
        each(part, test);

const LIST = [
    // Choosing
    [
        "IF",
        ([test, yes, no], { one }) => {
            const truth = toTruth(one(test));
            if (isError(truth)) return truth;
            if (truth) return yes ? one(yes) : 0;
            return no === undefined ? false : no ? one(no) : 0;
        },
    ],
    [
        "IFS",
        (parts, { one }) => {
            for (let index = 0; index + 1 < parts.length; index += 2) {
                const truth = toTruth(one(parts[index]));
                if (isError(truth)) return truth;
                if (truth) return one(parts[index + 1]);
            }
            return NOT_FOUND;
        },
    ],
    [
        "SWITCH",
        ([wantedPart, ...rest], { one }) => {
            const wanted = one(wantedPart);
            if (isError(wanted)) return wanted;
            for (let index = 0; index + 1 < rest.length; index += 2) {
                if (compareValues(one(rest[index]), wanted) === 0) return one(rest[index + 1]);
            }
            return rest.length % 2 ? one(rest.at(-1)) : NOT_FOUND;
        },
    ],
    [
        "CHOOSE",
        ([placePart, ...rest], { one }) => {
            const place = toNumberValue(one(placePart));
            if (isError(place)) return place;
            const part = rest[Math.trunc(place) - 1];
            return part ? one(part) : WRONG_VALUE;
        },
    ],
    [
        "IFERROR",
        ([part, other], { one }) => {
            const value = one(part);
            return isError(value) ? (other ? one(other) : 0) : value;
        },
    ],
    [
        "IFNA",
        ([part, other], { one }) => {
            const value = one(part);
            return isError(value) && value.code === NOT_FOUND.code
                ? other
                    ? one(other)
                    : 0
                : value;
        },
    ],
    ["AND", (parts, read) => isAnd(parts, read, (truth) => !truth) ?? true],
    ["OR", (parts, read) => isAnd(parts, read, (truth) => truth) ?? false],
    [
        "NOT",
        ([part], { one }) => {
            const truth = toTruth(one(part));
            return isError(truth) ? truth : !truth;
        },
    ],
    ["TRUE", () => true],
    ["FALSE", () => false],
    ["NA", () => NOT_FOUND],

    // Adding up and counting
    ["SUM", withNumbers(sum)],
    ["AVERAGE", withNumbers(average)],
    ["PRODUCT", withNumbers((numbers) => numbers.reduce((total, number) => total * number, 1))],
    ["MIN", withNumbers((numbers) => (numbers.length ? Math.min(...numbers) : 0))],
    ["MAX", withNumbers((numbers) => (numbers.length ? Math.max(...numbers) : 0))],
    [
        "MEDIAN",
        withNumbers((numbers) => {
            if (!numbers.length) return WRONG_NUMBER;
            const sorted = [...numbers].sort((a, b) => a - b);
            const middle = Math.floor(sorted.length / 2);
            return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
        }),
    ],
    [
        "COUNT",
        (parts, { many }) =>
            parts
                .flatMap(many)
                .filter(({ value, isTyped }) =>
                    isTyped ? !isError(toNumberValue(value)) : typeof value === "number",
                ).length,
    ],
    [
        "COUNTA",
        (parts, { many }) => parts.flatMap(many).filter(({ value }) => value !== null).length,
    ],
    [
        "COUNTBLANK",
        (parts, { many }) =>
            parts.flatMap(many).filter(({ value }) => value === null || value === "").length,
    ],
    ["COUNTIF", (parts, read) => placesWhere(parts, read).filter(Boolean).length],
    ["COUNTIFS", (parts, read) => placesWhere(parts, read).filter(Boolean).length],
    ["SUMIF", whereFunction(sum, oneTest)],
    ["SUMIFS", whereFunction(sum, manyTests)],
    ["AVERAGEIF", whereFunction(average, oneTest)],
    ["AVERAGEIFS", whereFunction(average, manyTests)],
    [
        "SUMPRODUCT",
        (parts, { many }) => {
            const lists = parts.map(many);
            if (lists.some((list) => list.length !== lists[0].length)) return WRONG_VALUE;
            let total = 0;
            for (let index = 0; index < lists[0].length; index += 1) {
                let product = 1;
                for (const list of lists) {
                    const { value } = list[index];
                    if (isError(value)) return value;
                    product *= typeof value === "number" ? value : 0;
                }
                total += product;
            }
            return total;
        },
    ],
    [
        "LARGE",
        ([list, place], read) => {
            const numbers = numbersIn([list], read);
            const at = toNumberValue(read.one(place));
            if (isError(numbers) || isError(at)) return isError(numbers) ? numbers : at;
            return [...numbers].sort((a, b) => b - a)[Math.ceil(at) - 1] ?? WRONG_NUMBER;
        },
    ],
    [
        "SMALL",
        ([list, place], read) => {
            const numbers = numbersIn([list], read);
            const at = toNumberValue(read.one(place));
            if (isError(numbers) || isError(at)) return isError(numbers) ? numbers : at;
            return [...numbers].sort((a, b) => a - b)[Math.ceil(at) - 1] ?? WRONG_NUMBER;
        },
    ],

    // Rounding and arithmetic
    ["ROUND", numeric((number, digits) => roundTo(number, digits, Math.round), 0, 0)],
    ["ROUNDUP", numeric((number, digits) => roundTo(number, digits, Math.ceil), 0, 0)],
    ["ROUNDDOWN", numeric((number, digits) => roundTo(number, digits, Math.floor), 0, 0)],
    ["TRUNC", numeric((number, digits) => roundTo(number, digits, Math.floor), 0, 0)],
    ["INT", numeric((number) => Math.floor(toFifteenDigits(number)), 0)],
    ["CEILING", numeric((number, step) => roundToStep(number, step, Math.ceil), 0, 1)],
    ["CEILING.MATH", numeric((number, step) => roundToStep(number, step, Math.ceil), 0, 1)],
    ["FLOOR", numeric((number, step) => roundToStep(number, step, Math.floor), 0, 1)],
    ["FLOOR.MATH", numeric((number, step) => roundToStep(number, step, Math.floor), 0, 1)],
    ["MROUND", numeric((number, step) => roundToStep(number, step, Math.round), 0, 1)],
    ["ABS", numeric(Math.abs, 0)],
    ["SIGN", numeric(Math.sign, 0)],
    ["POWER", numeric((number, power) => number ** power, 0, 0)],
    ["SQRT", numeric((number) => (number < 0 ? WRONG_NUMBER : Math.sqrt(number)), 0)],
    [
        "MOD",
        numeric(
            (number, by) => (by === 0 ? DIVIDED_BY_ZERO : number - by * Math.floor(number / by)),
            0,
            0,
        ),
    ],
    [
        "QUOTIENT",
        numeric((number, by) => (by === 0 ? DIVIDED_BY_ZERO : Math.trunc(number / by)), 0, 0),
    ],

    // Looking up
    ["VLOOKUP", lookUp(false)],
    ["HLOOKUP", lookUp(true)],
    [
        "LOOKUP",
        ([wantedPart, listPart, resultPart], { one, table }) => {
            const wanted = one(wantedPart);
            if (isError(wanted)) return wanted;
            let rows = table(listPart);
            if (rows.length < (rows[0]?.length ?? 0)) rows = flip(rows);
            const keys = rows.map((row) => row[0]);
            const at = findIn(keys, wanted ?? 0, 1);
            if (at === -1) return NOT_FOUND;
            if (!resultPart) return rows[at].at(-1);
            const results = table(resultPart).flat();
            return results[at] === undefined ? WRONG_PLACE : results[at];
        },
    ],
    [
        "MATCH",
        ([wantedPart, listPart, kindPart], { one, table }) => {
            const wanted = one(wantedPart);
            const kind = kindPart === undefined ? 1 : toNumberValue(kindPart ? one(kindPart) : 0);
            if (isError(wanted) || isError(kind)) return isError(wanted) ? wanted : kind;
            const at = findIn(table(listPart).flat(), wanted ?? 0, Math.sign(kind));
            return at === -1 ? NOT_FOUND : at + 1;
        },
    ],
    [
        "INDEX",
        ([tablePart, rowPart, columnPart], { one, table }) => {
            const rows = table(tablePart);
            let row = toNumberValue(rowPart ? one(rowPart) : null);
            let column = toNumberValue(columnPart ? one(columnPart) : null);
            if (isError(row) || isError(column)) return isError(row) ? row : column;
            // One row of cells: its only number is the column.
            if (rows.length === 1 && columnPart === undefined) [row, column] = [1, row];
            const found = rows[(Math.trunc(row) || 1) - 1]?.[(Math.trunc(column) || 1) - 1];
            return found === undefined ? WRONG_PLACE : found;
        },
    ],
    [
        "XLOOKUP",
        ([wantedPart, listPart, resultPart, otherPart, kindPart], { one, table }) => {
            const wanted = one(wantedPart);
            if (isError(wanted)) return wanted;
            const kind = kindPart ? toNumberValue(one(kindPart)) : 0;
            const list = table(listPart).flat();
            let at = findIn(list, wanted ?? 0, 0);
            if (at === -1 && kind === -1) at = findIn(list, wanted ?? 0, 1);
            if (at === -1) return otherPart ? one(otherPart) : NOT_FOUND;
            return table(resultPart).flat()[at] ?? null;
        },
    ],

    // What a value is
    ["ISNUMBER", byKind((value) => typeof value === "number")],
    ["ISTEXT", byKind((value) => typeof value === "string")],
    ["ISNONTEXT", byKind((value) => typeof value !== "string")],
    ["ISLOGICAL", byKind((value) => typeof value === "boolean")],
    ["ISBLANK", byKind((value) => value === null)],
    ["ISERROR", byKind(isError)],
    ["ISERR", byKind((value) => isError(value) && value.code !== NOT_FOUND.code)],
    ["ISNA", byKind((value) => isError(value) && value.code === NOT_FOUND.code)],
    [
        "N",
        byKind((value) =>
            isError(value) || typeof value === "number" ? value : value === true ? 1 : 0,
        ),
    ],
    ["VALUE", byKind((value) => toNumberValue(value === "" ? null : value))],

    // Texts
    ["CONCATENATE", text((...texts) => texts.join(""))],
    [
        "CONCAT",
        (parts, { many }) => {
            const values = parts.flatMap(many).map(({ value }) => value);
            return values.find(isError) ?? values.map(toTextValue).join("");
        },
    ],
    ["TRIM", text((value) => value.trim().replace(/ +/g, " "))],
    ["UPPER", text((value) => value.toUpperCase())],
    ["LOWER", text((value) => value.toLowerCase())],
    ["LEN", text((value) => value.length)],
    ["LEFT", text((value, count = "1") => value.slice(0, Number(count)))],
    ["RIGHT", text((value, count = "1") => (Number(count) ? value.slice(-Number(count)) : ""))],
    ["MID", text((value, from, count) => value.substr(Number(from) - 1, Number(count)))],
];

export const FUNCTIONS = new Map(LIST);
