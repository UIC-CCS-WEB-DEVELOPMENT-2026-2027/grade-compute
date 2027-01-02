// Class records laid out at random, for the tests of reading a file whose
// layout nobody has seen before (spec/roles/professor.md §12). Each comes with
// what is really in it. Every student is made up.
import { columnName } from "@/lib/spreadsheet/cells";

const SURNAMES =
    "Abad Bautista Cruz Domingo Enriquez Flores Garcia Hernandez Ignacio Javier Lopez Mendoza Navarro Ocampo Pascual Quinto Reyes Santos Torres Uy Valdez Yap Zamora".split(
        " ",
    );
const FIRST_NAMES =
    "Ana Ben Carla Dino Ella Franco Gina Hugo Iris Joel Kara Leo Mia Nico Olga Paolo Queenie Rafael Sara Tito".split(
        " ",
    );
const NAME_LABELS = ["NAME of Students", "Name", "Learners' Names", "STUDENT", "Student Name"];
const ITEMS_LABELS = ["Number of Items", "HIGHEST POSSIBLE SCORE", "No. of items", "Total Points"];
const GROUPS = [
    { name: "Written Works", tasks: ["Quiz", "Seatwork", "WW"] },
    { name: "Performance Tasks", tasks: ["PT", "Project", "Lab"] },
    { name: "CO 1", tasks: ["TLA", "AT"] },
    { name: "CO 2", tasks: ["TLA", "AT"] },
    { name: "Participation", tasks: ["Recitation", "Activity"] },
    { name: "Outputs", tasks: ["Essay", "Report"] },
];
const TERMS = ["Prelim", "Midterm", "Finals"];

// The same numbers for the same seed.
export function makeRandom(seed) {
    let state = seed * 7919 + 17;
    const next = () => {
        state = (state * 1103515245 + 12345) % 2147483648;
        return state / 2147483648;
    };
    return {
        next,
        between: (low, high) => low + Math.floor(next() * (high - low + 1)),
        pick: (list) => list[Math.floor(next() * list.length)],
        chance: (share) => next() < share,
    };
}

// One layout: { sheets, truth, options }. truth: { parts: [{ term, tasks:
// [{ column, items }], gradeColumn }], nameColumns, studentRows, names }.
export function makeRandomClassRecord(seed) {
    const random = makeRandom(seed);
    const options = {
        names: random.pick(["one", "one", "two", "formula"]),
        namesLabel: random.chance(0.8) ? random.pick(NAME_LABELS) : random.pick(["Roster", ""]),
        before: random.pick(["nothing", "nothing", "number", "id"]),
        hasSexLines: random.chance(0.25),
        items: random.pick(["above", "above", "above", "below", "title", "none"]),
        itemsLabel: random.chance(0.75) ? random.pick(ITEMS_LABELS) : "",
        isMerged: random.chance(0.6),
        isNumbered: random.chance(0.3),
        kind: random.pick(["mean", "mean", "totals", "table", "typed"]),
        base: random.pick([0, 40, 50]),
        hasPercents: random.chance(0.4),
        hasDates: random.chance(0.3),
        hasSection: random.chance(0.15),
        terms: random.chance(0.2) ? 3 : 1,
        titleRows: random.between(0, 4),
        isRounded: random.chance(0.3),
    };
    const { titleRows } = options;
    const groupRow = titleRows + (options.terms > 1 ? 2 : 1);
    const titleRow = groupRow + 1;
    const hasItemsAbove = options.items === "above";
    const itemsRowAbove = titleRow + 1;
    const first = titleRow + (hasItemsAbove ? 2 : 1);

    // The rows, as a grid that is filled in place.
    const rows = [];
    const merges = [];
    const put = (row, column, value) => {
        while (rows.length < row) rows.push([]);
        const cells = rows[row - 1];
        while (cells.length < column) cells.push(null);
        cells[column - 1] = value;
    };
    for (let row = 1; row <= titleRows; row += 1) {
        put(
            row,
            1,
            ["CLASS RECORD", "Subject: Made-up Studies", "Section: 2A", "SY 2026-2027"][row - 1],
        );
    }

    // The names.
    let column = 1;
    if (options.before !== "nothing") {
        put(titleRow, 1, options.before === "id" ? "Student No." : "No.");
        column = 2;
    }
    const nameColumn = column;
    column += options.names === "two" ? 2 : 1;
    if (options.names === "two") {
        put(titleRow, nameColumn, "Last Name");
        put(titleRow, nameColumn + 1, "First Name");
    } else if (options.namesLabel) put(titleRow, nameColumn, options.namesLabel);
    if (options.hasSection) {
        put(titleRow, column, "Section");
        column += 1;
    }

    const count = random.between(5, 25);
    const students = Array.from({ length: count }, (_, index) => ({
        last: SURNAMES[(index * 5 + seed) % SURNAMES.length],
        first: FIRST_NAMES[(index * 3 + seed) % FIRST_NAMES.length],
        skill: 0.55 + random.next() * 0.45,
    }));
    const studentRows = [];
    let row = first;
    students.forEach((_, index) => {
        if (options.hasSexLines && (index === 0 || index === Math.floor(count / 2))) {
            put(row, nameColumn, index === 0 ? "MALE" : "FEMALE");
            row += 1;
        }
        studentRows.push(row);
        row += 1;
    });
    const last = row - 1;
    const itemsRow = hasItemsAbove ? itemsRowAbove : options.items === "below" ? last + 1 : null;
    const names = students.map(({ last: surname, first: given }, index) => {
        const at = studentRows[index];
        if (options.before === "number") put(at, 1, index + 1);
        if (options.before === "id") put(at, 1, `2026-${String(index + 1).padStart(4, "0")}`);
        if (options.names === "two") {
            put(at, nameColumn, surname);
            put(at, nameColumn + 1, given);
        } else if (options.names === "formula") put(at, nameColumn, `=List!B${index + 2}`);
        else put(at, nameColumn, `${surname}, ${given}`);
        if (options.hasSection) put(at, column - 1, "BSIT-2A");
        return `${surname}, ${given}`;
    });
    if (itemsRow && options.itemsLabel) put(itemsRow, nameColumn, options.itemsLabel);

    // Each term's tasks, its computed columns and its grade.
    const parts = Array.from({ length: options.terms }, (_, termIndex) => {
        const start = column;
        const groups = [];
        const from = random.between(0, GROUPS.length - 1);
        const groupCount = random.between(2, 3);
        for (let index = 0; index < groupCount; index += 1) {
            const group = GROUPS[(from + index) % GROUPS.length];
            const letters = random.pick(group.tasks);
            groups.push({
                name: group.name,
                letters,
                tasks: Array.from({ length: random.between(1, 5) }, () => ({
                    items: random.pick([10, 15, 20, 25, 30, 50]),
                })),
            });
        }
        groups.push({ name: "Exam", letters: "", tasks: [{ items: random.pick([40, 60, 100]) }] });
        const weights = groupCount === 2 ? [30, 40, 30] : [20, 30, 20, 30];

        for (const group of groups) {
            group.start = column;
            group.tasks.forEach((task, index) => {
                task.column = column;
                let title =
                    group.letters === ""
                        ? "Exam"
                        : options.isNumbered
                          ? index + 1
                          : `${group.letters} ${index + 1}`;
                if (options.items === "title") title = `${title} (${task.items} pts)`;
                put(titleRow, column, title);
                if (itemsRow) put(itemsRow, column, task.items);
                column += 1;
            });
            group.end = column - 1;
        }
        groups.forEach((group, index) => {
            if (!group.letters) return;
            const percent = options.hasPercents ? ` (${weights[index]}%)` : "";
            put(groupRow, group.start, `${group.name}${percent}`);
            if (options.isMerged && group.end > group.start) {
                merges.push(
                    `${columnName(group.start)}${groupRow}:${columnName(group.end)}${groupRow}`,
                );
            }
        });
        const computed = column;
        column += groups.length;
        const grade = column;
        column += options.kind === "table" ? 2 : 1;
        groups.forEach((group, index) => put(titleRow, computed + index, `${group.name} Average`));
        put(titleRow, grade, options.kind === "table" ? "Initial Grade" : "Grade");
        if (options.kind === "table") put(titleRow, grade + 1, "Quarterly Grade");

        studentRows.forEach((at, index) => {
            const scores = groups.map((group) =>
                group.tasks.map(({ items }) =>
                    random.chance(0.06)
                        ? null
                        : Math.min(
                              items,
                              Math.round(
                                  items * (students[index].skill + random.next() * 0.2 - 0.1),
                              ),
                          ),
                ),
            );
            groups.forEach((group, groupIndex) =>
                group.tasks.forEach((task, taskIndex) =>
                    put(at, task.column, scores[groupIndex][taskIndex]),
                ),
            );
            const itemsOf = (task) =>
                itemsRow ? `${columnName(task.column)}$${itemsRow}` : String(task.items);
            const lift = (part) =>
                options.base ? `(${part})*${100 - options.base}+${options.base}` : `(${part})*100`;
            const formulas = groups.map(({ tasks, start: left, end: right }) => {
                const range = `${columnName(left)}${at}:${columnName(right)}${at}`;
                const top = itemsRow
                    ? `SUM(${columnName(left)}$${itemsRow}:${columnName(right)}$${itemsRow})`
                    : String(tasks.reduce((sum, { items }) => sum + items, 0));
                if (options.kind === "totals" || options.kind === "table") {
                    return lift(`SUM(${range})/${top}`);
                }
                const each = tasks.map(
                    (task) => `N(${columnName(task.column)}${at})/${itemsOf(task)}`,
                );
                return lift(`(${each.join("+")})/${tasks.length}`);
            });
            const sum = groups
                .map(
                    (_, groupIndex) =>
                        `${columnName(computed + groupIndex)}${at}*${weights[groupIndex]}%`,
                )
                .join("+");
            if (options.kind === "typed") {
                // The same numbers, without the formulas that gave them.
                const percents = groups.map(
                    ({ tasks }, groupIndex) =>
                        (tasks.reduce(
                            (total, { items }, taskIndex) =>
                                total + (scores[groupIndex][taskIndex] ?? 0) / items,
                            0,
                        ) /
                            tasks.length) *
                            (100 - options.base) +
                        options.base,
                );
                percents.forEach((value, groupIndex) =>
                    put(at, computed + groupIndex, Math.round(value * 100) / 100),
                );
                const total = percents.reduce(
                    (all, value, groupIndex) => all + (value * weights[groupIndex]) / 100,
                    0,
                );
                put(
                    at,
                    grade,
                    options.isRounded ? Math.round(total) : Math.round(total * 100) / 100,
                );
                return;
            }
            formulas.forEach((formula, groupIndex) =>
                put(at, computed + groupIndex, `=${formula}`),
            );
            put(
                at,
                grade,
                options.isRounded && options.kind !== "table" ? `=ROUND(${sum},0)` : `=${sum}`,
            );
            if (options.kind === "table") {
                put(at, grade + 1, `=VLOOKUP(${columnName(grade)}${at},List!$E$2:$F$6,2)`);
            }
        });
        if (options.terms > 1) {
            put(groupRow - 1, start, TERMS[termIndex]);
            merges.push(
                `${columnName(start)}${groupRow - 1}:${columnName(column - 1)}${groupRow - 1}`,
            );
        }
        return {
            term: options.terms > 1 ? TERMS[termIndex] : null,
            tasks: groups.flatMap(({ tasks }) => tasks),
            groups: groups.map(({ name, tasks }, index) => ({
                name,
                columns: tasks.map((task) => task.column),
                weight: weights[index],
            })),
            gradeColumn: grade,
        };
    });

    const dateColumns = [];
    if (options.hasDates) {
        column += 1;
        for (let day = 3; day <= 7; day += 1) {
            put(titleRow, column, { day: `2026-08-0${day}` });
            studentRows.forEach((at) => put(at, column, random.chance(0.1) ? 1 : 0));
            dateColumns.push(column);
            column += 1;
        }
    }

    const list = [
        ["No.", "Name", null, null, "From", "Grade"],
        ...names.map((name, index) => [index + 1, name]),
    ];
    [0, 60, 70, 80, 90].forEach((min, index) => {
        while (list.length < index + 2) list.push([]);
        const cells = list[index + 1];
        while (cells.length < 6) cells.push(null);
        cells[4] = min;
        cells[5] = [60, 75, 80, 88, 95][index];
    });
    return {
        options,
        sheets: [
            { name: "Record", rows, merges },
            { name: "List", rows: list },
        ],
        truth: {
            nameColumns: options.names === "two" ? [nameColumn, nameColumn + 1] : [nameColumn],
            parts,
            studentRows,
            names,
            itemsRow,
            dateColumns,
        },
    };
}
