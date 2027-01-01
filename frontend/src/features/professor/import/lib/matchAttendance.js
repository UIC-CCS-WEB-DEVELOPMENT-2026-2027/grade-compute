// The dates and marks of a class record file beside the class's
// (spec/roles/professor.md §12, "Import attendance"). Pure functions.
import { cellKey as recordCellKey } from "@/features/professor/lib/record";
import { formatSessionDate, getMarkCount } from "@/features/professor/lib/recordAttendance";
import { cellKey } from "@/lib/spreadsheet/cells";
import { getMeaning, isSavedCount, readMark } from "./readMark";

const STATUSES = ["present", "late", "absent"];
// The heading of a column that waits for its date: "Date", "Date 3".
const NO_DATE_YET = /^(?:dates?\W*\d*)?$/i;
export const isDay = (text) => /^20\d\d-\d\d-\d\d$/.test(text) && !Number.isNaN(Date.parse(text));

// Every column with a date, or a heading where one should be: { id, partId, sheet,
// term, column, text, day, keys }, keys being the marks in it.
function listColumns(ready) {
    return ready.flatMap(({ id, name, sheet, term, part }) => {
        const rows = [...part.students.map(({ row }) => row), ...part.nameless];
        return part.dates.map(({ column, day, text }) => ({
            id: `date:${id}:${column}`,
            partId: id,
            sheet: name,
            term,
            column,
            text,
            day,
            keys: rows.flatMap((row) => readMark(sheet.cells.get(cellKey(row, column)))?.key ?? []),
        }));
    });
}

// Gives each column its session: the class's own, a new one, or none. A class has
// one session a day, so a day that is used can't be used again.
function placeDates(columns, { sessions, terms }, answers) {
    const used = new Map(
        sessions.map(({ id, term, heldOn }) => [heldOn, { ref: id, term, column: null }]),
    );
    const labelOf = (term) => terms.find(({ key }) => key === term)?.label ?? term;
    const conflicts = [];
    const placed = new Map();
    const place = (column, heldOn) => {
        const there = used.get(heldOn);
        if (there && (there.column || there.term !== column.term)) {
            return { ...column, heldOn, state: "taken", where: there.term };
        }
        used.set(heldOn, { ref: there?.ref ?? null, term: column.term, column: column.id });
        return there
            ? { ...column, heldOn, ref: there.ref, state: "existing" }
            : { ...column, heldOn, ref: null, state: "new" };
    };
    // Why a day can't be chosen: { "2026-12-02": "Dec 2 is already in Midterm." }.
    const listTaken = ({ term }) =>
        Object.fromEntries(
            [...used].flatMap(([heldOn, there]) => {
                const day = formatSessionDate(heldOn);
                if (there.term !== term) {
                    return [[heldOn, `${day} is already in ${labelOf(there.term)}.`]];
                }
                return there.column
                    ? [[heldOn, `Another column in this sheet is for ${day}.`]]
                    : [];
            }),
        );

    // The real dates go first, so none of them is taken by what is typed for "12/2".
    for (const column of columns) {
        if (!column.keys.length) placed.set(column.id, { ...column, state: "blank" });
        else if (column.day) placed.set(column.id, place(column, column.day));
        else if (NO_DATE_YET.test(column.text.trim())) {
            placed.set(column.id, { ...column, state: "undated" });
        }
    }
    for (const column of columns) {
        if (placed.has(column.id)) continue;
        const given = answers[column.id];
        const taken = listTaken(column);
        const isTyped = given?.action === "type" && isDay(given.value) && !(given.value in taken);
        const isLeft = given?.action === "leave";
        conflicts.push({
            id: column.id,
            kind: "dates",
            type: "date",
            title: column.text,
            term: column.term,
            detail: column.sheet,
            count: column.keys.length,
            taken,
            answer: isTyped || isLeft ? given : null,
        });
        placed.set(
            column.id,
            isTyped
                ? place(column, given.value)
                : { ...column, state: isLeft ? "left" : "unclear" },
        );
    }
    return { dates: columns.map(({ id }) => placed.get(id)), conflicts };
}

// ready: matchTerms' parts that are imported. classData: matchFile's, with
// attendance (the class's settings, or null), sessions ([{ id, term, heldOn, marks }])
// and savedMarks (getSavedMarks'). students: matchStudents'. answers: the resolved
// conflicts. Returns:
//   attendance  { isOff, dates, marks }. isOff: the file has marks and the class
//               doesn't take attendance.
//               dates: [{ id, partId, sheet, term, text, heldOn, ref (the class's
//               session, or null), state }]. state is "new", "existing", "taken"
//               (where: that day's term), "undated" (marks under "Date"), "blank" (no
//               marks), "left", or "unclear" while it waits.
//               marks: [{ id, dateId, term, entryId, saved, status, state }]. state is
//               "new", "same", "used", "kept", "left", and "different" or "unclear"
//               (what it means) while it waits
//   conflicts   dates, then values, then marks
export function matchAttendance(ready, classData, students, answers) {
    const { attendance: settings = null, sessions = [], savedMarks = {}, terms } = classData;
    const columns = listColumns(ready);
    if (!settings) {
        const isOff = columns.some(({ keys }) => keys.length > 0);
        return { attendance: { isOff, dates: [], marks: [] }, conflicts: [] };
    }

    const { dates, conflicts } = placeDates(columns, { sessions, terms }, answers);
    const isLeftOut = (key) => answers[`value:${key}`]?.action === "leave";
    const marked = new Set(
        sessions.filter(({ marks }) => Object.keys(marks ?? {}).length).map(({ id }) => id),
    );
    const sheets = new Map(ready.map(({ id, sheet }) => [id, sheet]));
    const cells = dates.flatMap((date) => {
        if (!["new", "existing"].includes(date.state)) return [];
        const inDate = students
            .filter(({ state, rows }) => state === "matched" && date.partId in rows)
            .map(({ entry, rows }) => {
                const at = cellKey(rows[date.partId], date.column);
                return {
                    date,
                    entry,
                    given: readMark(sheets.get(date.partId).cells.get(at)),
                    saved: savedMarks[recordCellKey(entry.id, date.ref)] ?? null,
                };
            });
        // An empty cell is Present, because the sheets count it as no absence. Where the
        // class has marks for that day and none of them says so, it stays unmarked, as
        // it is in a downloaded file.
        const isPresent = (cell) => !cell.given && cell.saved === "present";
        const isEmptyPresent = !marked.has(date.ref) || inDate.some(isPresent);
        // Nobody has a mark once all that is there is left out.
        const hasMarks = !date.keys.every(isLeftOut);
        return inDate.filter(({ given, saved }) =>
            given ? true : hasMarks && (isEmptyPresent || saved !== null),
        );
    });

    // What can't be read is asked once for the whole file.
    const values = new Map();
    for (const { date, entry, given, saved } of cells) {
        if (!given || getMeaning(given, settings).status) continue;
        if (saved && isSavedCount(given, getMarkCount(saved, settings))) continue;
        const value = values.get(given.key) ?? {
            id: `value:${given.key}`,
            kind: "values",
            type: "value",
            title: given.text,
            count: 0,
            first: { name: entry.name, heldOn: date.heldOn },
            ...getMeaning(given, settings),
        };
        value.count += 1;
        values.set(given.key, value);
    }
    const ofValues = [...values].map(([, value]) => {
        const answer = answers[value.id];
        const isRight =
            answer?.action === "leave" ||
            (answer?.action === "pick" && STATUSES.includes(answer.value));
        return { ...value, answer: isRight ? answer : null };
    });
    const answerOf = new Map(ofValues.map(({ id, answer }) => [id, answer]));

    const ofMarks = [];
    const marks = cells.map(({ date, entry, given, saved }) => {
        const id = `mark:${date.id}:${entry.id}`;
        const mark = { id, dateId: date.id, term: date.term, entryId: entry.id, saved };
        const answer = given ? answerOf.get(`value:${given.key}`) : null;
        const isSameCount =
            !answer && given && saved && isSavedCount(given, getMarkCount(saved, settings));
        if (isSameCount) return { ...mark, status: saved, state: "same" };
        if (answer?.action === "leave") return { ...mark, status: null, state: "left" };
        const status = given ? (answer?.value ?? getMeaning(given, settings).status) : "present";
        if (!status) return { ...mark, status, state: "unclear" };
        if (saved === null) return { ...mark, status, state: "new" };
        if (saved === status) return { ...mark, status, state: "same" };
        const chosen = answers[id];
        const action = ["keep", "use"].includes(chosen?.action) ? chosen.action : null;
        ofMarks.push({
            id,
            kind: "marks",
            type: "mark",
            title: entry.name,
            term: date.term,
            heldOn: date.heldOn,
            saved,
            given: status,
            isEmpty: !given,
            answer: action ? chosen : null,
        });
        return { ...mark, status, state: { keep: "kept", use: "used" }[action] ?? "different" };
    });
    return {
        attendance: { isOff: false, dates, marks },
        conflicts: [...conflicts, ...ofValues, ...ofMarks],
    };
}
