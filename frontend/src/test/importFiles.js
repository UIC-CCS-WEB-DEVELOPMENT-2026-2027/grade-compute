// Made-up class record sheets for the tests of importing one: a heading for each
// group of tasks, the tasks' names, their number of items, then the students.
import { columnName } from "@/lib/spreadsheet/cells";

// groups: [[heading, [[title, items], …]], …]. rows: [[name, scores], …], a score
// for each task from left to right, null for an empty cell.
export function makeTermSheet(name, groups, rows) {
    const heads = [null];
    const titles = ["NAME of Students"];
    const items = ["Number of Items"];
    const merges = [];
    for (const [heading, tasks] of groups) {
        const from = heads.length + 1;
        heads.push(heading, ...Array(tasks.length - 1).fill(null));
        for (const [title, most] of tasks) {
            titles.push(title);
            items.push(most);
        }
        if (tasks.length > 1) {
            merges.push(`${columnName(from)}1:${columnName(from + tasks.length - 1)}1`);
        }
    }
    return {
        name,
        merges,
        rows: [heads, titles, items, ...rows.map(([student, scores]) => [student, ...scores])],
    };
}

// The same sheet with attendance after its last column: a heading over a column for
// each date. headings: "2026-08-17" for a real date, any other text as it is. marks:
// for each student, a mark for each date, null for an empty cell.
export function addAttendance({ name, merges, rows }, headings, marks) {
    const from = Math.max(...rows.map((row) => row.length));
    const more = (row, cells) => [
        ...Array.from({ length: from }, (_, at) => row[at] ?? null),
        ...cells,
    ];
    const toHeading = (text) => (/^\d{4}-\d\d-\d\d$/.test(text) ? { day: text } : text);
    const [heads, titles, items, ...students] = rows;
    const last = from + headings.length;
    return {
        name,
        merges:
            headings.length > 1
                ? [...merges, `${columnName(from + 1)}1:${columnName(last)}1`]
                : merges,
        rows: [
            more(heads, ["Attendance"]),
            more(titles, headings.map(toHeading)),
            items,
            ...students.map((row, index) => more(row, marks[index] ?? [])),
        ],
    };
}
