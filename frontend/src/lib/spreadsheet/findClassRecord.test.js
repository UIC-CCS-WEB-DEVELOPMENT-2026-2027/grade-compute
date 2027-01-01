import { describe, expect, it } from "vitest";
import { collegeSheets, mastersSheets, STUDENTS } from "@/test/classRecordFiles";
import { addAttendance, makeTermSheet } from "@/test/importFiles";
import { makeWorkbook } from "@/test/workbook";
import { columnNumber } from "./cells";
import { findClassRecord, findClassRecords } from "./findClassRecord";

const findIn = (sheets, index = 0, answers = null) => {
    const workbook = makeWorkbook(sheets);
    return findClassRecord(workbook, workbook.sheets[index], answers);
};
const pathOf = ({ title, groups }) => [...groups.map(({ name }) => name), title].join(" › ");

// A plain class record: two quizzes and an exam, with a grade.
function plainSheet({ head = ["Name", "Quiz 1", "Quiz 2", "Exam", "Grade"], items } = {}) {
    const top = [head, ...(items ? [items] : [])];
    const first = top.length + 1;
    return {
        name: "Midterm",
        rows: [
            ...top,
            ...STUDENTS.map((student, index) => {
                const row = first + index;
                return [
                    student,
                    6 + (index % 4),
                    12 + index,
                    30 + index * 3,
                    `=(B${row}/10+C${row}/20)/2*50+D${row}/60*50`,
                ];
            }),
        ],
    };
}

describe("findClassRecord", () => {
    it("finds the college layout's terms, tasks, students and dates", () => {
        const workbook = makeWorkbook(collegeSheets());
        const records = findClassRecords(workbook);
        expect(records.map(({ parts }) => parts.length)).toEqual([1, 1, 1, 0]);
        // The Summary has grades, not scores.
        expect(records[3].missing).toEqual(["tasks"]);

        // Midterm's names are formulas that point at Prelim.
        const [part] = records[1].parts;
        expect(part).toMatchObject({
            term: { name: "Midterm", order: 2 },
            nameColumns: [1],
            firstRow: 4,
            lastRow: 11,
            itemsRow: 3,
            hasFormulas: true,
            nameless: [],
            leftOut: [],
            withoutScores: [],
            unsure: [],
        });
        expect(part.students).toEqual(STUDENTS.map((name, index) => ({ row: 4 + index, name })));
        expect(part.tasks.map(pathOf)).toEqual([
            "CO1 › TLA.1",
            "CO1 › TLA.2",
            "CO1 › TLA.3",
            "CO1 › AT.1",
            "CO1 › AT.2",
            "CO2 › TLA.4",
            "CO2 › TLA.5",
            "CO2 › AT.3",
            "CO2 › AT.4",
            "CO2 › AT.5",
            "CO3 › TLA.6",
            "CO3 › TLA.7",
            "CO3 › AT.6",
            "CO3 › AT.7",
            // Headed "Score", under "Exam".
            "Exam",
        ]);
        expect(part.tasks.map(({ items }) => items)).toEqual([
            10, 10, 10, 20, 30, 10, 10, 20, 30, 40, 10, 10, 20, 30, 60,
        ]);
        expect(part.grade.title).toBe("Grade");
        // Under a heading "Date", with real dates in the row of highest scores.
        expect(part.dates.map(({ day }) => day)).toEqual(["2026-10-12", "2026-10-14"]);
    });

    it("finds the dates whose marks are letters, and no other column of words", () => {
        const sheet = makeTermSheet(
            "Prelim",
            [["Quizzes", ["Quiz 1", "Quiz 2", "Quiz 3"].map((title) => [title, 10])]],
            ["Santos, Ana", "Cruz, Ben", "Reyes, Carla", "Diaz, Dino"].map((name, index) => [
                name,
                [5 + index, 6, 7],
            ]),
        );
        const headings = ["2026-08-17", "12/2", "Day 3", "Seat", "Date"];
        const marks = [
            ["P", "L", "present", "Front row", null],
            ["A", null, "A", "By the door", null],
            [null, "Excused today", "late", "Front row", null],
            ["P", "Left at noon", "P", "Back row", null],
        ];
        const [part] = findIn([addAttendance(sheet, headings, marks)]).parts;
        expect(part.dates.map(({ day, text }) => day ?? text)).toEqual([
            "2026-08-17",
            "12/2",
            "Day 3",
            "Date",
        ]);
        expect(part.tasks).toHaveLength(3);
    });

    it("finds the Master's layout, with a student whose name is missing", () => {
        const { parts } = findIn(mastersSheets());
        const [part] = parts;
        expect(parts).toHaveLength(1);
        expect(part).toMatchObject({ term: null, itemsRow: 5, nameless: [13], unsure: [] });
        expect(part.students).toHaveLength(STUDENTS.length - 1);
        expect(part.tasks.slice(3).map(pathOf)).toEqual([
            "Assessment Tasks › CO 1 › AT 1",
            "Assessment Tasks › CO 1 › AT 2",
            "Assessment Tasks › CO 2 › AT 1",
            "Assessment Tasks › CO 3 › AT 1",
            "Assessment Tasks › CO 4 › AT 1",
            "Assessment Tasks › CO 4 › AT 2",
            "Midterm Exam",
            "Finals Exam",
        ]);
        expect(part.grade.column).toBe(columnNumber("U"));
    });

    it("finds the highest scores under the students", () => {
        const sheet = plainSheet();
        sheet.rows.push(["HIGHEST POSSIBLE SCORE", 10, 20, 60]);
        const last = sheet.rows.length;
        sheet.rows.slice(1, -1).forEach((cells, index) => {
            const row = index + 2;
            cells[4] = `=(B${row}/B$${last}+C${row}/C$${last})/2*50+D${row}/D$${last}*50`;
        });
        const [part] = findIn([sheet]).parts;
        expect(part).toMatchObject({ itemsRow: last, lastRow: last - 1, unsure: [] });
        expect(part.tasks.map(({ items }) => items)).toEqual([10, 20, 60]);
    });

    it("finds highest scores typed in the formulas or in the names", () => {
        const inFormulas = findIn([plainSheet()]).parts[0];
        expect(inFormulas.tasks.map(({ items }) => items)).toEqual([10, 20, 60]);
        expect(inFormulas.unsure).toEqual([]);

        const head = ["Name", "Quiz 1 (10 pts)", "Quiz 2 (20 pts)", "Exam /60", "Grade"];
        const sheet = plainSheet({ head });
        sheet.rows.slice(1).forEach((cells) => (cells[4] = 80));
        const inNames = findIn([sheet]).parts[0];
        expect(inNames.tasks.map(({ title, items }) => [title, items])).toEqual([
            ["Quiz 1", 10],
            ["Quiz 2", 20],
            ["Exam", 60],
        ]);
        expect(inNames).toMatchObject({ hasFormulas: false, unsure: [] });
    });

    it("says it isn't sure when the file doesn't give the highest scores", () => {
        const sheet = plainSheet();
        sheet.rows.slice(1).forEach((cells) => (cells[4] = 80));
        const [part] = findIn([sheet]).parts;
        expect(part.tasks.map(({ items }) => items)).toEqual([null, null, null]);
        expect(part.unsure).toEqual(["items"]);
    });

    it("finds a task with a highest score and no scores yet, with or without formulas", () => {
        const rows = (toGrade) => [
            ["Name", "Quiz 1", "Quiz 2", "Exam", "Grade"],
            ["Highest score", 10, 20, 60],
            ...STUDENTS.map((student, index) => [
                student,
                6 + (index % 4),
                null,
                30 + index * 3,
                toGrade(index + 3, index),
            ]),
        ];
        const titlesOf = (toGrade) =>
            findIn([{ name: "Midterm", rows: rows(toGrade) }]).parts[0].tasks.map(
                ({ title, items }) => [title, items],
            );
        const expected = [
            ["Quiz 1", 10],
            ["Quiz 2", 20],
            ["Exam", 60],
        ];
        expect(titlesOf((row) => `=(B${row}/10+C${row}/20)/2*50+D${row}/60*50`)).toEqual(expected);
        expect(titlesOf((_, index) => 75 + index)).toEqual(expected);
    });

    it("keeps apart the numbers that the grade doesn't count", () => {
        const sheet = plainSheet({ items: ["Number of items", 10, 20, 60] });
        sheet.rows[0].push("Extra");
        sheet.rows.slice(2).forEach((cells, index) => cells.push(index % 3));
        const [part] = findIn([sheet]).parts;
        expect(part.tasks).toHaveLength(3);
        expect(part.leftOut).toEqual([{ column: 6, title: "Extra" }]);
    });

    it("reads a line such as Male as no student, and last and first names as one", () => {
        const head = ["Last Name", "First Name", "Quiz 1", "Quiz 2"];
        const rows = [
            head,
            ["MALE"],
            ["Abad", "Andrea", 5, 9],
            ["Cruz", "Carlo", 7, 8],
            ["FEMALE"],
            ["Flores", "Faye", 10, 6],
            ["Number of items", null, 10, 10],
        ];
        const [part] = findIn([{ name: "Prelim", rows }]).parts;
        expect(part.students).toEqual([
            { row: 3, name: "Abad, Andrea" },
            { row: 4, name: "Cruz, Carlo" },
            { row: 6, name: "Flores, Faye" },
        ]);
        expect(part.tasks.map(({ items }) => items)).toEqual([10, 10]);
    });

    it("reads terms side by side as one part each", () => {
        const head = [null, "Prelim", null, null, "Midterm", null, null];
        const names = ["Name", "Quiz 1", "Exam", "Grade", "Quiz 1", "Exam", "Grade"];
        const items = ["Number of items", 10, 50, null, 20, 60];
        const rows = STUDENTS.map((student, index) => {
            const row = index + 4;
            return [
                student,
                5 + (index % 5),
                30 + index,
                `=B${row}/B$3*40+C${row}/C$3*60`,
                10 + index,
                40 + index,
                `=E${row}/E$3*40+F${row}/F$3*60`,
            ];
        });
        const { parts } = findIn([
            { name: "Record", rows: [head, names, items, ...rows], merges: ["B1:D1", "E1:G1"] },
        ]);
        const columns = parts.map(({ term, tasks }) => [
            term.name,
            tasks.map(({ column }) => column),
        ]);
        expect(columns).toEqual([
            ["Prelim", [2, 3]],
            ["Midterm", [5, 6]],
        ]);
        expect(parts.map(({ grade }) => grade.column)).toEqual([4, 7]);
    });

    it("finds one student under the labels a class record has, and not without them", () => {
        const rowsFor = (names, items) => [
            [names, "Quiz 1", "Quiz 2", "Exam", "Grade"],
            [items, 10, 20, 60],
            ["Abad, Andrea", 6, 12, 30, "=(B3/B2+C3/C2)/2*50+D3/D2*50"],
        ];
        const [part] = findIn([
            { name: "Midterm", rows: rowsFor("Name", "Number of items") },
        ]).parts;
        expect(part.students).toEqual([{ row: 3, name: "Abad, Andrea" }]);
        expect(part.tasks.map(({ title, items }) => [title, items])).toEqual([
            ["Quiz 1", 10],
            ["Quiz 2", 20],
            ["Exam", 60],
        ]);
        expect(part.unsure).toEqual([]);
        for (const labels of [
            ["Name", null],
            ["Product", "Number of items"],
        ]) {
            expect(findIn([{ name: "Midterm", rows: rowsFor(...labels) }]).parts).toEqual([]);
        }
    });

    it("finds no class record in a form, a list of names or an empty sheet", () => {
        expect(findIn([{ name: "Empty", rows: [] }])).toMatchObject({
            parts: [],
            missing: ["students"],
        });
        const list = STUDENTS.map((student) => [student, "BSIT-2A"]);
        expect(findIn([{ name: "List", rows: [["Name", "Section"], ...list] }]).parts).toEqual([]);
        const form = [
            ["Request form"],
            ["Name:", "Abad, Andrea"],
            ["Date needed:", { day: "2026-09-01" }],
            ["Amount:", 250],
            ["Approved by:", "Cruz, Carlo"],
        ];
        expect(findIn([{ name: "Form", rows: form }]).parts).toEqual([]);
    });

    it("finds no class record in names beside a small table, or in a price list", () => {
        const grades = [
            [60, 75, 80],
            [70, 80, 85],
            [80, 90, 95],
        ];
        const names = [...STUDENTS, ...STUDENTS.map((name) => `${name} Jr`)];
        const beside = names.map((name, index) => [name, ...(grades[index] ?? [])]);
        const head = ["Name", "Quiz 1", "Quiz 2", "Quiz 3"];
        expect(findIn([{ name: "List", rows: [head, ...beside] }]).parts).toEqual([]);

        const prices = [
            ["Chair", "Wood House", 5, 1200, 30],
            ["Table", "Metal Works", 2, 4500, 12],
            ["Lamp", "Bright Lights", 8, 650, 45],
            ["Shelf", "Oak Traders", 3, 2100, 27],
        ];
        const rows = [["Item", "Supplier", "Quantity", "Price", "Days"], ...prices];
        expect(findIn([{ name: "Supplies", rows }]).parts).toEqual([]);
    });

    it("doesn't take a sheet's title, or a line beside it, for a group", () => {
        const makeRows = (top) => {
            const { rows } = plainSheet({ items: ["Number of items", 10, 20, 60] });
            const moved = rows.slice(2).map((cells, index) => {
                const row = index + 4;
                const grade = `=SUM(B${row}:C${row})/SUM(B$3:C$3)*50+D${row}/D$3*50`;
                return [...cells.slice(0, 4), grade];
            });
            return [top, rows[0], rows[1], ...moved];
        };
        for (const top of [
            [null, "CLASS RECORD"],
            ["Second semester", null, null, "Exams"],
        ]) {
            const [part] = findIn([{ name: "Midterm", rows: makeRows(top) }]).parts;
            expect(part.tasks.slice(0, 2).map(({ groups }) => groups)).toEqual([[], []]);
        }
    });

    it("ends a heading that isn't merged where the formulas do", () => {
        const head = [null, "CO 1", null, null, "Exam"];
        const names = ["Name", "TLA 1", "Test 1", "Test 2", "Score", "Grade"];
        const items = ["Number of items", 10, 20, 30, 50];
        const rows = STUDENTS.map((student, index) => {
            const row = index + 4;
            const tests = `SUM(C${row}:D${row})/SUM(C$3:D$3)*40`;
            const grade = `=B${row}/B$3*30+${tests}+E${row}/E$3*30`;
            return [student, 4 + (index % 6), 9 + index, 15 + index, 30 + index, grade];
        });
        const [part] = findIn([{ name: "Midterm", rows: [head, names, items, ...rows] }]).parts;
        expect(part.tasks.map(pathOf)).toEqual(["CO 1 › TLA 1", "Test 1", "Test 2", "Exam"]);
    });

    it("follows what the professor shows instead of its own reading", () => {
        const sheet = plainSheet({ items: ["Number of items", 10, 20, 60] });
        const [part] = findIn([sheet], 0, {
            nameColumns: [1],
            firstRow: 4,
            lastRow: 6,
            itemsRow: null,
            taskColumns: [2, 4],
            gradeColumns: [5],
            items: { 2: 15, 4: 75 },
        }).parts;
        expect(part.students.map(({ row }) => row)).toEqual([4, 5, 6]);
        expect(part.tasks.map(({ column, items }) => [column, items])).toEqual([
            [2, 15],
            [4, 75],
        ]);
        expect(part.unsure).toEqual([]);
    });

    it("looks for what the professor hasn't shown yet, from what they have", () => {
        // A list of helpers, longer than the class and without a heading.
        const helpers = ["Uy, Ben", "Lim, Cora", "Go, Dan", "Sy, Eve", "Tan, Flo", "Ong, Gil"];
        const sheet = {
            name: "Record",
            rows: [
                ["Helper", null, "Learner", "Quiz 1", "Quiz 2", "Exam"],
                ["Number of items", null, null, 10, 20, 60],
                ...STUDENTS.map((student, index) => [
                    helpers[index] ?? null,
                    null,
                    student,
                    6 + (index % 4),
                    12 + index,
                    30 + index * 3,
                ]),
            ],
        };
        const shown = findIn([sheet], 0, { nameColumns: [3] });
        expect(shown.place).toEqual({
            nameColumns: [3],
            firstRow: 3,
            lastRow: STUDENTS.length + 2,
            itemsRow: 2,
        });
        expect(shown.parts[0].tasks.map(({ column }) => column)).toEqual([4, 5, 6]);
        expect(shown.parts[0].students.map(({ name }) => name)).toEqual(STUDENTS);
        // The first student moved down: the rest is found again from there.
        expect(findIn([sheet], 0, { nameColumns: [3], firstRow: 6 }).place).toMatchObject({
            firstRow: 6,
            lastRow: STUDENTS.length + 2,
        });
        expect(findIn([sheet], 0, { nameColumns: [3], lastRow: 5 }).place).toMatchObject({
            firstRow: 3,
            lastRow: 5,
        });
        // No row of highest scores, and no grade.
        const [without] = findIn([sheet], 0, { nameColumns: [3], itemsRow: null }).parts;
        expect(without.itemsRow).toBeNull();
        expect(without.unsure).toEqual(["items"]);
        expect(findIn([plainSheet()], 0, { gradeColumns: [] }).parts[0].grade).toBeNull();
    });

    it("takes student numbers in place of names, down to a footer", () => {
        const makeRows = (makeCode) => [
            ["Student no.", "Quiz 1", "Quiz 2", "Exam"],
            ["Number of items", 10, 20, 60],
            ...STUDENTS.map((_, index) => [makeCode(index), 6 + (index % 4), 12 + index, 30]),
            ["Prepared by: Rosa Reyes", null, null, 1],
        ];
        for (const makeCode of [(index) => 2023001 + index, (index) => `M${index + 1}`]) {
            const sheet = { name: "Record", rows: makeRows(makeCode) };
            const { place, parts } = findIn([sheet], 0, { nameColumns: [1] });
            expect(place).toMatchObject({ firstRow: 3, lastRow: STUDENTS.length + 2, itemsRow: 2 });
            expect(parts[0].students).toHaveLength(STUDENTS.length);
            expect(parts[0].students[0].name).toBe(String(makeCode(0)));
        }
    });

    it("puts last names first, whichever column they are in", () => {
        const rows = (head) => [
            [...head, "Quiz 1", "Quiz 2", "Exam"],
            ["Number of items", null, 10, 20, 60],
            ...STUDENTS.map((student, index) => {
                const [last, first] = student.split(", ");
                const names = head[0] === "Last name" ? [last, first] : [first, last];
                return [...names, 6 + (index % 4), 12 + index, 30 + index];
            }),
        ];
        for (const head of [
            ["Last name", "First name"],
            ["First name", "Last name"],
        ]) {
            const answers = { nameColumns: [1, 2], firstRow: 3 };
            const [part] = findIn([{ name: "Record", rows: rows(head) }], 0, answers).parts;
            expect(part.students.map(({ name }) => name)).toEqual(STUDENTS);
        }
    });

    it("says where the students are in a sheet without tasks", () => {
        const rows = [["Name", "Section"], ...STUDENTS.map((student) => [student, "BSIT-2A"])];
        const { parts, place } = findIn([{ name: "List", rows }], 0, { nameColumns: [1] });
        expect(parts).toEqual([]);
        expect(place).toEqual({
            nameColumns: [1],
            firstRow: 2,
            lastRow: STUDENTS.length + 1,
            itemsRow: null,
        });
        expect(findIn([{ name: "Notes", rows: [["Hello"]] }]).place).toBeNull();
    });
});
