import { expect, test } from "vitest";
import { describeAttendance } from "@/features/professor/import/lib/describeAttendance";

const textsOf = (lists) =>
    Object.fromEntries(lists.map(({ title, items }) => [title, items.map(({ text }) => text)]));
const TERMS = [
    { key: "prelim", label: "Prelim" },
    { key: "midterm", label: "Midterm" },
];
const day = (id, state, more) => ({
    id,
    state,
    sheet: "Prelim",
    term: "prelim",
    text: id,
    heldOn: id,
    ...more,
});
const describe = (attendance, more = {}, parts = [{ tasks: [] }, { tasks: [] }]) =>
    describeAttendance(
        { parts, attendance: { isOff: false, dates: [], marks: [], ...attendance } },
        {
            terms: TERMS,
            academicYear: "2026-2027",
            roster: [
                { id: 1, name: "Ana Santos" },
                { id: 2, name: "Ben Cruz" },
            ],
            ...more,
        },
    );

test("attendance: the dates and the marks, and who was late or absent", () => {
    const mark = (dateId, entryId, status, state = "new") => ({ dateId, entryId, status, state });
    const { summary, lists, notes } = describe({
        dates: [
            day("2026-08-17", "new"),
            day("2026-08-19", "existing"),
            day("12/2", "unclear", { heldOn: undefined }),
            day("12/9", "left", { heldOn: undefined }),
            day("2026-08-24", "blank"),
        ],
        marks: [
            mark("2026-08-17", 1, "absent"),
            mark("2026-08-17", 2, "present"),
            mark("2026-08-19", 1, "late"),
            mark("2026-08-19", 2, "present", "same"),
            mark("2026-08-19", 3, "late", "different"),
            mark("2026-08-19", 4, null, "unclear"),
            mark("2026-08-19", 5, "late", "kept"),
        ],
    });
    expect(summary).toEqual([
        "Dates: 1 new, 1 already in your class, 1 needs your choice, 1 left out",
        "Marks: 3 new, 1 the same as in your class, 2 need your choice, 1 not used",
    ]);
    expect(textsOf(lists)).toEqual({
        "New dates": ["Aug 17: 1 present, 1 absent (Prelim)"],
        "Dates already in your class": ["Aug 19 (Prelim)"],
        "Late or absent": ["Ana Santos. Aug 17: Absent, Aug 19: Late"],
        "Left out": ["12/9 (Prelim)"],
    });
    expect(notes).toEqual([]);
});

test("attendance: dates of another term, columns without a date, and a year that can't be right", () => {
    const { summary, notes } = describe({
        dates: [
            day("2026-08-17", "taken", { where: "prelim", term: "midterm", sheet: "Midterm" }),
            day("2026-08-19", "taken", { where: "prelim", term: "midterm", sheet: "Midterm" }),
            day("2026-09-02", "taken", { where: "midterm" }),
            day("2026-09-09", "taken", { where: "prelim" }),
            day("Date", "undated", { heldOn: undefined }),
            day("2024-08-17", "new"),
        ],
    });
    expect(summary[0]).toBe("Dates: 1 new, 5 left out");
    expect(notes).toEqual([
        "Aug 17 and Aug 19 are already in Prelim.",
        "Sep 2 is already in Midterm.",
        "Two columns in Prelim are for Sep 9. The first one is used.",
        "Prelim has 1 column with marks but no date. Type its date in your file to import it.",
        "Aug 17, 2024 isn't in this class's school year, 2026–2027. Check the year in your file.",
    ]);
    const dates = [day("2024-08-17", "new")];
    expect(describe({ dates }, { academicYear: undefined }).notes).toEqual([]);
});

test("attendance: nothing to say without any, and why it can't go in", () => {
    expect(describe({})).toBeNull();
    expect(describe({ dates: [day("2026-08-17", "blank")] })).toBeNull();
    expect(describe({ isOff: true }).summary).toBe(
        "This file has attendance, but this class doesn't take it. Turn it on in Class settings to import it.",
    );
});
