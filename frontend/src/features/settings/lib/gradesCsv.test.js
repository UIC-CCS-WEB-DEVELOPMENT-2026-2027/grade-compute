// Download your grades (F14, T-3): one row for each task the app shows, and the CSV
// text a spreadsheet opens with every name right and nothing run as a formula.
import { describe, expect, it } from "vitest";
import {
    inOnePeriod,
    makeApiEnrolments,
    makeTermsEnrolment,
    withTermGrades,
} from "@/test/apiFixtures.js";
import { makeTask } from "@/test/fixtures.js";
import { getGradeRows, toCsv } from "./gradesCsv.js";

const FIRST = { semester: "first", academicYear: "2026-2027" };
const COLUMNS = [
    "Semester",
    "Academic year",
    "Subject code",
    "Subject",
    "Professor",
    "Term",
    "Criterion",
    "Task",
    "Added by",
    "Highest score",
    "Official score",
    "Your score",
    "Official term grade",
    "Expected term grade",
];

// The rows under the headings, each as { heading: cell }.
function rowsOf(enrolments, semester = FIRST) {
    const [headings, ...rows] = getGradeRows([{ ...semester, enrolments }]);
    return rows.map((row) => Object.fromEntries(headings.map((name, index) => [name, row[index]])));
}

describe("getGradeRows", () => {
    it("gives each task one row, with what the app calls everything", () => {
        const [enrolment] = makeApiEnrolments();
        expect(getGradeRows([{ ...FIRST, enrolments: [enrolment] }])[0]).toEqual(COLUMNS);

        const rows = rowsOf([enrolment]);
        expect(rows).toHaveLength(4);
        expect(rows[0]).toEqual({
            Semester: "First Semester",
            "Academic year": "2026–2027",
            "Subject code": "IT101",
            Subject: "Computer Systems Servicing",
            Professor: enrolment.class.professorName,
            Term: "Prelim",
            Criterion: "Classwork › AT",
            Task: "AT 1 - Chapter 4 Quiz",
            "Added by": "Professor",
            "Highest score": "20",
            "Official score": "18",
            "Your score": "",
            "Official term grade": "90",
            "Expected term grade": "90",
        });
        expect(rows[1]).toMatchObject({
            Task: "AT 2 - Pop Quiz",
            "Added by": "You",
            "Official score": "",
            "Your score": "45",
        });
    });

    it("repeats each term's grades on its rows, with up to 2 decimals", () => {
        const rows = rowsOf([makeTermsEnrolment()]);
        const grades = (term) =>
            rows
                .filter((row) => row.Term === term)
                .map((row) => [row["Official term grade"], row["Expected term grade"]]);
        // Prelim is finalized, so its expected grade is its official one.
        expect(grades("Prelim")).toEqual([
            ["86.4", "86.4"],
            ["86.4", "86.4"],
            ["86.4", "86.4"],
        ]);
        expect(grades("Midterm")).toEqual([
            ["91.6", "91.6"],
            ["91.6", "91.6"],
        ]);
        // Finals is still being entered, with the student's own score on Lab 4.
        expect(grades("Finals")).toEqual([
            ["81.6", "85.2"],
            ["81.6", "85.2"],
            ["81.6", "85.2"],
        ]);

        const thirds = makeTermsEnrolment(
            {},
            {
                prelim: { Labs: [makeTask("x", 3, 2, null, { title: "Lab 1" })], Exam: [] },
            },
        );
        expect(rowsOf([thirds])[0]["Official term grade"]).toBe("66.67");
    });

    it("leaves a term with no score without a grade", () => {
        const empty = makeTermsEnrolment(
            {},
            {
                prelim: { Labs: [makeTask("x", 10, null, null, { title: "Lab 1" })], Exam: [] },
            },
        );
        expect(rowsOf([empty])[0]).toMatchObject({
            Task: "Lab 1",
            "Official score": "",
            "Your score": "",
            "Official term grade": "",
            "Expected term grade": "",
        });
    });

    it("keeps a score of 0", () => {
        const zero = makeTermsEnrolment(
            {},
            {
                prelim: { Labs: [makeTask("x", 10, 0, 0, { title: "Lab 1" })], Exam: [] },
            },
        );
        expect(rowsOf([zero])[0]).toMatchObject({
            "Official score": "0",
            "Your score": "0",
            "Official term grade": "0",
        });
    });

    it("leaves out the terms the class doesn't show, and uses its own term names", () => {
        const onePeriod = withTermGrades(inOnePeriod(makeTermsEnrolment({})), {});
        const rows = rowsOf([onePeriod]);
        expect(rows.map((row) => row.Term)).toEqual(Array(3).fill("Whole course"));
    });

    it("gives a subject with no tasks one row with its details", () => {
        const nothing = { Labs: [], Exam: [] };
        const empty = makeTermsEnrolment(
            {},
            { prelim: nothing, midterm: nothing, finals: nothing },
        );
        const rows = rowsOf([empty]);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({ "Subject code": "IT101", Term: "", Task: "" });
    });

    it("gives the scores, and no grades, when the rule can't be read", () => {
        const unreadable = { ...makeTermsEnrolment(), rule: null, ruleProblem: true };
        const rows = rowsOf([unreadable]);
        expect(rows).toHaveLength(8);
        expect(rows[0]).toMatchObject({
            Criterion: "",
            Task: "Lab 1",
            "Official score": "84",
            "Official term grade": "",
            "Expected term grade": "",
        });
    });

    it("leaves out tasks under a criterion the rule no longer has, as the app does", () => {
        const left = makeTermsEnrolment(
            {},
            {
                prelim: {
                    Labs: [makeTask("x", 10, 9, null, { title: "Lab 1" })],
                    Gone: [makeTask("y", 10, 1, null, { title: "Old quiz" })],
                },
            },
        );
        expect(rowsOf([left]).map((row) => row.Task)).not.toContain("Old quiz");
    });

    it("keeps the semesters in the order the API lists them: the current one, then the newest", () => {
        const [enrolment] = makeApiEnrolments();
        const rows = getGradeRows([
            { semester: "second", academicYear: "2026-2027", enrolments: [] },
            { ...FIRST, enrolments: [enrolment] },
            { semester: "summer", academicYear: "2025-2026", enrolments: [enrolment] },
        ]).slice(1);
        expect([...new Set(rows.map((row) => `${row[0]} ${row[1]}`))]).toEqual([
            "First Semester 2026–2027",
            "Summer 2025–2026",
        ]);
    });
});

describe("toCsv", () => {
    it("starts with the mark that tells Excel the letters, and ends each line as Excel does", () => {
        expect(toCsv([["Name"], ["Niño Peña"]])).toBe("\uFEFFName\r\nNiño Peña\r\n");
    });

    it("keeps quotes, commas and line breaks inside their cell", () => {
        expect(toCsv([['The "big" quiz', "Quiz 1, part 2", "two\nlines", "plain"]])).toBe(
            '\uFEFF"The ""big"" quiz","Quiz 1, part 2","two\nlines",plain\r\n',
        );
    });

    it.each(["=1+1", "@x", "-x", "+x", "\uFF1D1+1", " =1+1"])(
        "puts an apostrophe in front of %s, so it never runs as a formula",
        (text) => {
            expect(toCsv([[text]])).toBe(`\uFEFF'${text}\r\n`);
        },
    );

    it.each(["+63", "-5", "-5.25", "18", "86.4"])("leaves the number %s as it is", (text) => {
        expect(toCsv([[text]])).toBe(`\uFEFF${text}\r\n`);
    });
});
