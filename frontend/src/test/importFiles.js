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
