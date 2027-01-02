// The attendance an import found, in the words of its first screen
// (spec/roles/professor.md §12, "Import attendance"). Pure functions.
import { plural } from "@/features/professor/lib/record";
import { MARK_LABELS, formatSessionDate } from "@/features/professor/lib/recordAttendance";
import { formatDay, formatList } from "@/lib/format";
import { joinCounts } from "./joinCounts";

const ATTENDANCE_OFF =
    "This file has attendance, but this class doesn't take it. Turn it on in Class settings to import it.";
const GOES_IN = new Set(["new", "used"]);

const needs = (count) => (count === 1 ? "needs your choice" : "need your choice");
const isOrAre = (list, one, many) => (list.length === 1 ? one : many);
const listDays = (dates, format = formatSessionDate) =>
    formatList(dates.map(({ heldOn }) => format(heldOn)));

// Why some dates aren't imported, and the ones whose year can't be right.
function describeProblems(dates, { terms, academicYear = "" }) {
    const inState = (state) => dates.filter((date) => date.state === state);
    const valuesOf = (list, name) => [...new Set(list.map((date) => date[name]))];
    const taken = inState("taken");
    const elsewhere = taken.filter(({ where, term }) => where !== term);
    const twice = taken.filter(({ where, term }) => where === term);
    const undated = inState("undated");
    const years = academicYear.split("-");
    const wrongYear = inState("new").filter(
        ({ heldOn }) => academicYear && !years.includes(heldOn.slice(0, 4)),
    );
    return [
        ...valuesOf(elsewhere, "where").map((where) => {
            const found = elsewhere.filter((date) => date.where === where);
            const { label } = terms.find(({ key }) => key === where);
            return `${listDays(found)} ${isOrAre(found, "is", "are")} already in ${label}.`;
        }),
        ...twice.map(
            ({ sheet, heldOn }) =>
                `Two columns in ${sheet} are for ${formatSessionDate(heldOn)}. The first one is used.`,
        ),
        ...valuesOf(undated, "sheet").map((sheet) => {
            const found = undated.filter((date) => date.sheet === sheet);
            const columns = plural(found.length, "column");
            return `${sheet} has ${columns} with marks but no date. Type ${isOrAre(found, "its date", "their dates")} in your file to import ${isOrAre(found, "it", "them")}.`;
        }),
        ...(wrongYear.length
            ? [
                  `${listDays(wrongYear, formatDay)} ${isOrAre(wrongYear, "isn't", "aren't")} in this class's school year, ${years.join("–")}. Check the year in your file.`,
              ]
            : []),
    ];
}

// match: matchFile's. classData: matchFile's, with academicYear ("2026-2027").
// Returns { summary, lists, notes }, or null for a file without attendance. summary is
// a line for the dates and one for the marks, or why none of it goes in.
export function describeAttendance({ parts, attendance }, classData) {
    const { isOff, dates, marks } = attendance;
    if (isOff) return { summary: ATTENDANCE_OFF, lists: [], notes: [] };
    if (dates.every(({ state }) => state === "blank")) return null;

    const inState = (...states) => dates.filter(({ state }) => states.includes(state));
    const count = (...states) => marks.filter(({ state }) => states.includes(state)).length;
    const unclear = inState("unclear").length;
    const waiting = count("different", "unclear");
    const ofDates = joinCounts([
        [inState("new").length, "new"],
        [inState("existing").length, "already in your class"],
        [unclear, needs(unclear)],
        [inState("left", "taken", "undated").length, "left out"],
    ]);
    const ofMarks = joinCounts([
        [count("new", "used"), "new"],
        [count("same"), "the same as in your class"],
        [waiting, needs(waiting)],
        [count("kept", "left"), "not used"],
    ]);

    const hasSheets = parts.filter(({ tasks }) => tasks).length > 1;
    const inSheet = (text, { sheet }) => (hasSheets ? `${text} (${sheet})` : text);
    const going = marks.filter(({ state }) => GOES_IN.has(state));
    const countMarks = ({ id }) =>
        joinCounts(
            Object.entries(MARK_LABELS).map(([status, label]) => [
                going.filter((mark) => mark.dateId === id && mark.status === status).length,
                label.toLowerCase(),
            ]),
        );
    const toItems = (list, describe) =>
        list.map((date) => ({ key: date.id, text: inSheet(describe(date), date) }));
    const dayOf = new Map(dates.map(({ id, heldOn }) => [id, heldOn]));
    const notPresent = new Map();
    for (const { dateId, entryId, status } of going) {
        if (status === "present") continue;
        const days = notPresent.get(entryId) ?? [];
        days.push(`${formatSessionDate(dayOf.get(dateId))}: ${MARK_LABELS[status]}`);
        notPresent.set(entryId, days);
    }
    return {
        summary: [`Dates: ${ofDates}`, ...(ofMarks ? [`Marks: ${ofMarks}`] : [])],
        lists: [
            {
                title: "New dates",
                items: toItems(inState("new"), (date) =>
                    [formatSessionDate(date.heldOn), countMarks(date)].filter(Boolean).join(": "),
                ),
            },
            {
                title: "Dates already in your class",
                items: toItems(inState("existing"), ({ heldOn }) => formatSessionDate(heldOn)),
            },
            {
                title: "Late or absent",
                items: classData.roster
                    .filter(({ id }) => notPresent.has(id))
                    .map(({ id, name }) => ({
                        key: id,
                        text: `${name}. ${notPresent.get(id).join(", ")}`,
                    })),
            },
            { title: "Left out", items: toItems(inState("left"), ({ text }) => text) },
        ].filter(({ items }) => items.length),
        notes: describeProblems(dates, classData),
    };
}
