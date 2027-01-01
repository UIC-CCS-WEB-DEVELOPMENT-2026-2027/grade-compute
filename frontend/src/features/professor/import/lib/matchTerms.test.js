import { expect, test } from "vitest";
import { NO_TERM, matchTerms } from "@/features/professor/import/lib/matchTerms";
import { getClassTerms } from "@/lib/terms";
import { readTerm } from "@/lib/spreadsheet/labels";

const TERMS = getClassTerms("prelim-midterm-finals");
const WHOLE = getClassTerms("whole-course");

// Sheets by name, each with one class record on it.
const makeRecords = (...names) =>
    names.map((name) => ({ sheet: { name }, parts: [{ term: readTerm(name), unsure: [] }] }));
const match = (records, chosen, values = {}) =>
    matchTerms(records, { terms: TERMS, ...values }, chosen).parts.map(({ term, state }) =>
        state === "ready" ? term : state,
    );

test("sheets go to the term they are named after", () => {
    expect(match(makeRecords("Prelim", "MIDTERM Grades", "Final"))).toEqual([
        "prelim",
        "midterm",
        "finals",
    ]);
    expect(match(makeRecords("Term 1", "Term 2"))).toEqual(["prelim", "midterm"]);
});

test("a sheet with nothing on it is only named", () => {
    const records = [...makeRecords("Prelim"), { sheet: { name: "Summary" }, parts: [] }];
    expect(matchTerms(records, { terms: TERMS }).unused).toEqual(["Summary"]);
});

test("one sheet goes to a class with one period, and several ask", () => {
    const whole = { terms: WHOLE };
    expect(match(makeRecords("BSIT 2A"), {}, whole)).toEqual(["prelim"]);
    expect(match(makeRecords("Prelim", "Midterm"), {}, whole)).toEqual(["unclear", "unclear"]);
});

test("a sheet that doesn't say its term asks, and so do four quarters", () => {
    expect(match(makeRecords("BSIT 2A"))).toEqual(["unclear"]);
    expect(match(makeRecords("Q1", "Q2", "Q3", "Q4"))).toEqual(Array(4).fill("unclear"));
});

test("two sheets for one term ask, until the professor picks one", () => {
    const records = makeRecords("Prelim lec", "Prelim lab", "Midterm");
    expect(match(records)).toEqual(["unclear", "unclear", "midterm"]);
    expect(match(records, { "Prelim lab#0": "prelim" })).toEqual(["unclear", "prelim", "midterm"]);
    expect(match(records, { "Prelim lab#0": "prelim", "Prelim lec#0": NO_TERM })).toEqual([
        "skipped",
        "prelim",
        "midterm",
    ]);
});

test("what the professor picks wins, and no two sheets have one term", () => {
    const records = makeRecords("Prelim", "Midterm");
    expect(match(records, { "Prelim#0": "midterm" })).toEqual(["midterm", "unclear"]);
    expect(match(records, { "Prelim#0": "midterm", "Midterm#0": "midterm" })).toEqual([
        "midterm",
        "unclear",
    ]);
});

test("a sheet that may not be a class record is left out beside one that is", () => {
    const [list] = makeRecords("List");
    const doubtful = { ...list, parts: [{ ...list.parts[0], unsure: ["items", "tasks"] }] };
    const whole = { terms: WHOLE };
    expect(match([...makeRecords("BSIT 2A"), doubtful], {}, whole)).toEqual(["prelim", "doubtful"]);
    expect(match([...makeRecords("Prelim"), doubtful])).toEqual(["prelim", "doubtful"]);
    expect(match([...makeRecords("Prelim"), doubtful], { "List#0": "finals" })).toEqual([
        "prelim",
        "finals",
    ]);
    // Alone, it is what the professor chose the file for.
    expect(match([doubtful], {}, whole)).toEqual(["prelim"]);
    expect(match([doubtful])).toEqual(["unclear"]);
});

test("a finalized term takes nothing", () => {
    expect(match(makeRecords("Prelim", "Midterm"), {}, { closedTerms: ["prelim"] })).toEqual([
        "finalized",
        "midterm",
    ]);
});

test("terms side by side on one sheet are told apart by name", () => {
    const [{ sheet, parts }] = makeRecords("Grades");
    const records = [
        {
            sheet,
            parts: ["Prelim", "Midterm"].map((name) => ({ ...parts[0], term: readTerm(name) })),
        },
    ];
    const found = matchTerms(records, { terms: TERMS }).parts;
    expect(found.map(({ name, term }) => [name, term])).toEqual([
        ["Grades, Prelim", "prelim"],
        ["Grades, Midterm", "midterm"],
    ]);
});
