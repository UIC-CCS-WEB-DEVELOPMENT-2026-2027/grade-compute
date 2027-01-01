// The two layouts the school's professors use, rebuilt with made-up students
// and scores. files/college.xlsx and files/masters.xlsx are these same sheets,
// saved by Excel.
import { columnName } from "@/lib/spreadsheet/cells";

export const STUDENTS = [
    "Abad, Andrea",
    "Bautista, Ben",
    "Cruz, Carlo",
    "Dela Peña, Diana",
    "Enriquez, Elias",
    "Flores, Faye",
    "Garcia, Gino",
    "Hernandez, Hazel",
];

// Made-up scores, the same every time.
function makeScore(row, column, items) {
    return Math.round(items * (0.5 + (((row * 7 + column * 11) % 50) / 50) * 0.5));
}

// --- College: three term sheets and a Summary -------------------------------

const OUTCOMES = [
    { name: "CO1", tla: 3, at: 2 },
    { name: "CO2", tla: 2, at: 3 },
    { name: "CO3", tla: 2, at: 2 },
];
const FIRST_ROW = 4;

// Each CO is TLA 30% and AT 70%, all COs 70% of the grade, the exam 30%. Every
// score is lifted from a base of 40, and an empty one counts as 0. days: the two
// dates of its attendance, where the third student is absent and the fifth late.
function collegeTerm(name, namesFrom, days) {
    const groups = [];
    const titles = [];
    const items = [];
    const merges = [];
    let column = 2;
    let tlaNumber = 1;
    let atNumber = 1;
    const outcomes = OUTCOMES.map(({ name: outcome, tla, at }) => {
        const first = column;
        for (let count = 0; count < tla; count += 1) {
            titles.push(`TLA.${tlaNumber++}`);
            items.push(10);
        }
        for (let count = 0; count < at; count += 1) {
            titles.push(`AT.${atNumber++}`);
            items.push(20 + count * 10);
        }
        groups.push(outcome, ...Array(tla + at - 1).fill(null));
        merges.push(`${columnName(first)}1:${columnName(first + tla + at - 1)}1`);
        column += tla + at;
        return { outcome, tla: [first, first + tla - 1], at: [first + tla, column - 1] };
    });
    const exam = column;
    groups.push("Exam");
    titles.push("Score");
    items.push(60);

    // A percentage for each task, then the means and the grade.
    const percents = exam + 1;
    const toPercent = (at) => percents + at - 2;
    const means = percents + titles.length;
    const grade = means + OUTCOMES.length * 2;
    const dates = grade + 2;
    const mean = ([from, to], row) =>
        `=AVERAGE(${columnName(toPercent(from))}${row}:${columnName(toPercent(to))}${row})`;

    const top = [
        ["NAME of Students", ...groups, "Transmuted"],
        [null, ...titles, ...titles, ...outcomes.flatMap(() => ["TLA", "AT"]), "Grade", "Status"],
        ["Number of Items", ...items],
    ];
    top[0][means - 1] = "Average";
    top[0][dates - 1] = "Date";
    merges.push(`A1:A2`, `${columnName(percents)}1:${columnName(means - 1)}1`);
    days.forEach((day, at) => {
        top[2][dates - 1 + at] = { day };
    });

    const students = STUDENTS.map((student, index) => {
        const row = FIRST_ROW + index;
        const scores = items.map((most, at) =>
            (index + at) % 9 ? makeScore(row, at, most) : null,
        );
        const lifted = titles.map(
            (_, at) => `=${columnName(at + 2)}${row}/${columnName(at + 2)}$3*60+40`,
        );
        const averages = outcomes.flatMap(({ tla, at }) => [mean(tla, row), mean(at, row)]);
        const weighted = outcomes.map(
            (_, at) =>
                `${columnName(means + at * 2)}${row}*0.3+${columnName(means + at * 2 + 1)}${row}*0.7`,
        );
        const gradeCell = `${columnName(grade)}${row}`;
        return [
            namesFrom ? `=${namesFrom}!A${row}` : student,
            ...scores,
            ...lifted,
            ...averages,
            `=((${weighted.join(")+(")}))/3*0.7+${columnName(toPercent(exam))}${row}*0.3`,
            `=IF(${gradeCell}>=75,"Passed","Failed")`,
            index === 2 ? 1 : 0,
            index === 4 ? 0.5 : 0,
        ];
    });
    return { name, merges, rows: [...top, ...students], gradeColumn: columnName(grade) };
}

export function collegeSheets() {
    const terms = [
        collegeTerm("Prelim", null, ["2026-08-17", "2026-08-19"]),
        collegeTerm("Midterm", "Prelim", ["2026-10-12", "2026-10-14"]),
        collegeTerm("Finals", "Prelim", ["2026-11-30", "2026-12-02"]),
    ];
    const summary = STUDENTS.map((_, index) => {
        const row = FIRST_ROW + index;
        return [
            `=Prelim!A${row}`,
            ...terms.map(({ name, gradeColumn }) => `=${name}!${gradeColumn}${row}`),
            `=AVERAGE(B${row}:D${row})`,
        ];
    });
    return [
        ...terms.map(({ name, merges, rows }) => ({ name, merges, rows })),
        {
            name: "Summary",
            rows: [
                ["Final grades"],
                [],
                ["Name", "Prelim", "Midterm", "Finals", "Final Grade"],
                ...summary,
            ],
        },
    ];
}

// --- Master's: one sheet for the whole course -------------------------------

const LONG_HEADING =
    "Teaching-Learning Activities: recitation, seatwork, board work and every other short activity done in the classroom (30%)";
const SCALE = [
    [99, "1.0"],
    [97, "1.1"],
    [95, "1.2"],
    [93, "1.3"],
    [91, "1.4"],
    [89, "1.5"],
    [87, "1.6"],
    [85, "1.7"],
    [83, "1.8"],
    [81, "1.9"],
];

// TLA 30%, four course outcomes 10% each, two exams 15% each, lifted from a base
// of 40, rounded to a whole number, then a 1.0 to 2.0 scale.
export function mastersSheets() {
    const first = 6;
    const titles = ["TLA 1", "TLA 2", "TLA 3", "AT 1", "AT 2", "AT 1", "AT 1", "AT 1", "AT 2"];
    const items = [20, 15, 30, 50, 40, 100, 50, 30, 30, 60, 80];
    const groups = [
        [2, 4],
        [5, 6],
        [7, 7],
        [8, 8],
        [9, 10],
        [11, 11],
        [12, 12],
    ];
    const percents = 14;
    const weights = [0.3, 0.1, 0.1, 0.1, 0.1, 0.15, 0.15];
    const grade = percents + groups.length;
    const scale = SCALE.reduceRight(
        (rest, [min, value]) => `IF(${columnName(grade)}ROW>=${min},"${value}",${rest})`,
        '"2.0"',
    );
    const rows = [
        ["CLASS RECORD"],
        [
            "NAME of Students",
            LONG_HEADING,
            null,
            null,
            "Assessment Tasks (40%)",
            ...Array(5).fill(null),
            "Midterm Exam",
            "Finals Exam",
        ],
        [null, null, null, null, "CO 1", null, "CO 2", "CO 3", "CO 4"],
        [null, ...titles, "Score", "Score"],
        ["Number of items", ...items],
        ...STUDENTS.map((student, index) => {
            const row = first + index;
            const mean = ([from, to]) => {
                const parts = [];
                for (let at = from; at <= to; at += 1) {
                    parts.push(`N(${columnName(at)}${row})/${columnName(at)}$5*60+40`);
                }
                return `=(${parts.join("+")})/${parts.length}`;
            };
            const sum = weights.map((weight, at) => `${columnName(percents + at)}${row}*${weight}`);
            return [
                index === 7 ? null : student,
                ...items.map((most, at) => ((index + at) % 8 ? makeScore(row, at, most) : null)),
                null,
                ...groups.map(mean),
                `=ROUND(${sum.join("+")},0)`,
                `=VALUE(${scale.replaceAll("ROW", String(row))})`,
                `=IF(${columnName(grade)}${row}>=85,"Passed","No Credit")`,
            ];
        }),
    ];
    return [
        {
            name: "Master's",
            rows,
            merges: ["B2:D2", "E2:J2", "E3:F3", "I3:J3"],
        },
    ];
}

// --- A layout nothing is found in ------------------------------------------

// Students by code instead of by name, headings in Filipino, and typed grades
// without a formula. files/codes.xlsx has two of these sheets, for 12 students.
export const makeCodeRows = (count = 5) => [
    ["Mag-aaral", "Una 20%", "Ikalawa 30%", "Ikatlo 50%", "Marka"],
    ...Array.from({ length: count }, (_, index) => [
        `M${index + 1}`,
        6 + index,
        12 + index,
        30,
        80 + index,
    ]),
];
