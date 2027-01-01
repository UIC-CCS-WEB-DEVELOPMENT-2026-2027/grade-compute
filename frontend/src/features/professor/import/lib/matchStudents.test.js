import { expect, test } from "vitest";
import { matchStudents } from "@/features/professor/import/lib/matchStudents";

const ROSTER = [
    { id: 11, name: "Ana Santos" },
    { id: 12, name: "Juan Dela Cruz" },
    { id: 13, name: "Diana Dela Peña" },
];
// A sheet with these names, from row 4 down.
const makePart = (id, ...names) => ({
    id,
    name: id,
    part: { students: names.map((name, index) => ({ row: index + 4, name })) },
});
const match = (parts, answers, { roster = ROSTER, former } = {}) =>
    matchStudents([parts].flat(), { roster, former }, answers);
const states = ({ students }) =>
    students.map(({ name, state, entry }) => [name, entry?.id ?? state]);

test("students are matched in any order, however their names are written", () => {
    const found = match(makePart("Prelim", "DELA CRUZ,  Juan", "Dela Peña, Diana", "Santos, Ana"));
    expect(states(found)).toEqual([
        ["DELA CRUZ,  Juan", 12],
        ["Dela Peña, Diana", 13],
        ["Santos, Ana", 11],
    ]);
    expect(found.conflicts).toEqual([]);
});

test("one student in several sheets is one", () => {
    const found = match([
        makePart("Prelim", "Ana Santos"),
        makePart("Midterm", "X Y", "Santos, Ana"),
    ]);
    expect(found.students[0].rows).toEqual({ Prelim: 4, Midterm: 5 });
});

test("a close name is suggested, never matched by itself", () => {
    const parts = makePart("Prelim", "Santos, Ana M.");
    const found = match(parts);
    expect(states(found)).toEqual([["Santos, Ana M.", "unclear"]]);
    expect(found.conflicts).toEqual([
        {
            id: "student:ana m. santos#1",
            kind: "students",
            type: "student",
            title: "Santos, Ana M.",
            detail: "row 4 in Prelim",
            text: "No student in your class has exactly this name.",
            suggested: [{ value: 11, name: "Ana Santos" }],
            others: [
                { value: 13, name: "Diana Dela Peña" },
                { value: 12, name: "Juan Dela Cruz" },
            ],
            answer: null,
        },
    ]);

    const pick = { "student:ana m. santos#1": { action: "pick", value: 12 } };
    expect(states(match(parts, pick))).toEqual([["Santos, Ana M.", 12]]);
    const leave = { "student:ana m. santos#1": { action: "leave" } };
    expect(states(match(parts, leave))).toEqual([["Santos, Ana M.", "skipped"]]);
    expect(match(parts, leave).conflicts[0].answer).toEqual({ action: "leave" });
});

test("a missing accent asks", () => {
    expect(states(match(makePart("Prelim", "Dela Pena, Diana")))).toEqual([
        ["Dela Pena, Diana", "unclear"],
    ]);
});

test("a name two students of the class share asks, with both of them", () => {
    const roster = [...ROSTER, { id: 14, name: "Santos, Ana" }];
    const [conflict] = match(makePart("Prelim", "Ana Santos"), {}, { roster }).conflicts;
    expect(conflict.text).toBe("Two students in your class have this name.");
    expect(conflict.suggested.map(({ value }) => value)).toEqual([11, 14]);
});

test("two with one name are told apart by their emails", () => {
    const roster = [
        ...ROSTER,
        { id: 14, name: "Santos, Ana", email: "ana.s@school.test" },
        { id: 15, name: "Ana Santos", email: "ana2@school.test" },
    ].slice(1);
    const [conflict] = match(makePart("Prelim", "Ana Santos"), {}, { roster }).conflicts;
    expect(conflict.suggested.map(({ detail }) => detail)).toEqual([
        "ana.s@school.test",
        "ana2@school.test",
    ]);
    expect(conflict.others.every(({ detail }) => detail === undefined)).toBe(true);
});

test("one row for each sheet is said once", () => {
    const [conflict] = match([
        makePart("Prelim", "Ana M. Santos"),
        makePart("Midterm", "Ana M. Santos"),
        makePart("Finals", "Juan Dela Cruz", "Ana M. Santos"),
    ]).conflicts;
    expect(conflict.detail).toBe("row 4 in Prelim and Midterm, row 5 in Finals");
});

test("a name the file has twice asks for each row, and no student is chosen twice", () => {
    const parts = makePart("Prelim", "Ana Santos", "Juan Dela Cruz", "Santos, Ana");
    const first = match(parts);
    expect(first.conflicts.map(({ detail }) => detail)).toEqual([
        "row 4 in Prelim",
        "row 6 in Prelim",
    ]);
    const second = match(parts, { "student:ana santos#1": { action: "pick", value: 11 } });
    expect(states(second)[0]).toEqual(["Ana Santos", 11]);
    const other = second.conflicts[1];
    expect([...other.suggested, ...other.others].map(({ value }) => value)).toEqual([13]);
});

test("a student matched by name isn't suggested for another row", () => {
    const found = match(makePart("Prelim", "Ana Santos", "Ana M. Santos"));
    expect(states(found)).toEqual([
        ["Ana Santos", 11],
        ["Ana M. Santos", "notJoined"],
    ]);
});

test("the same student written in another way in another sheet is suggested there", () => {
    const found = match([makePart("Prelim", "Ana Santos"), makePart("Midterm", "Ana M. Santos")]);
    expect(states(found)).toEqual([
        ["Ana Santos", 11],
        ["Ana M. Santos", "unclear"],
    ]);
});

test("students who haven't joined and who left are told apart", () => {
    const found = match(
        makePart("Prelim", "Elias Enriquez", "Flores, Faye"),
        {},
        { former: [{ name: "Faye Flores" }] },
    );
    expect(states(found)).toEqual([
        ["Elias Enriquez", "notJoined"],
        ["Flores, Faye", "left"],
    ]);
});

test("one who left and joined again is in the class", () => {
    const found = match(makePart("Prelim", "Ana Santos"), {}, { former: [{ name: "Ana Santos" }] });
    expect(states(found)).toEqual([["Ana Santos", 11]]);
});

test("a class with no students yet has none to match", () => {
    expect(states(match(makePart("Prelim", "Ana Santos"), {}, { roster: [] }))).toEqual([
        ["Ana Santos", "notJoined"],
    ]);
});
