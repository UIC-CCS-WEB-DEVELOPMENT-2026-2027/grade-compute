// @vitest-environment jsdom
// "Show where things are" (spec/roles/professor.md §12, T-JM-230), by mouse and
// by keyboard.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { findClassRecords } from "@/lib/spreadsheet/findClassRecord";
import { setupBrowserTests } from "@/test/browser";
import { collegeSheets, makeCodeRows } from "@/test/classRecordFiles";
import { makeWorkbook } from "@/test/workbook";
import { SheetMapDialog } from "./SheetMapDialog";

setupBrowserTests();

// Nothing is found in this one.
const ODD_ROWS = makeCodeRows();
const ODD_ANSWERS = {
    nameColumns: [1],
    firstRow: 2,
    lastRow: 6,
    itemsRow: null,
    taskColumns: [2, 3, 4],
    items: { 2: 100, 3: 100, 4: 100 },
    gradeColumns: [5],
};

function open(sheets, answers = {}) {
    const workbook = makeWorkbook(sheets);
    const onDone = vi.fn();
    const onClose = vi.fn();
    const records = findClassRecords(workbook, answers);
    render(<SheetMapDialog {...{ workbook, records, answers, onDone, onClose }} />);
    return { onDone, onClose };
}

const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const asks = (name) => expect(screen.getByRole("heading", { name: new RegExp(name) })).toBeTruthy();
const grid = () => screen.getByRole("grid");
const choose = (text, options) =>
    fireEvent.click(within(grid()).getByRole("gridcell", { name: text }), options);
const says = (text) => expect(screen.getByRole("status").textContent).toBe(text);
const key = (name, options) => fireEvent.keyDown(document.activeElement, { key: name, ...options });

// Answers everything about the odd sheet, up to its columns of scores.
function answerOdd() {
    choose("M1");
    press("Next");
    press("Next");
    press("Next");
    press("There isn't one");
}

describe("Show where things are", () => {
    it("starts each question from what was found", async () => {
        const { onDone } = open(collegeSheets().slice(0, 1));
        asks("Which column has the students' names");
        expect(screen.getByText(/1 of 6/)).toBeTruthy();
        expect(screen.getByText("Choose any cell in it.")).toBeTruthy();
        says("Column A");
        press("Next");
        asks("Who is the first student");
        says("Row 4: Abad, Andrea");
        press("Next");
        asks("Who is the last student");
        says("Row 11: Hernandez, Hazel");
        press("Next");
        asks("Which row has the highest possible scores");
        says("Row 3: Number of Items");
        press("Next");
        asks("Which columns are scores");
        press("Next");
        asks("Which column is the term's grade");
        press("Next");
        const [name] = collegeSheets();
        expect(onDone).toHaveBeenCalledWith({
            [name.name]: expect.objectContaining({ nameColumns: [1], firstRow: 4, itemsRow: 3 }),
        });
    });

    it("asks about a sheet with nothing found, and for its highest scores", () => {
        const { onDone } = open([{ name: "Una", rows: ODD_ROWS }]);
        says("");
        press("Next");
        says("Choose the column with the names.");

        choose("M1");
        says("Column A");
        press("Next");
        says("Row 2: M1");
        press("Next");
        says("Row 6: M5");
        press("Next");
        press("There isn't one");

        asks("Which columns are scores");
        says("Columns B to D");
        choose("12");
        says("Columns B and D");
        choose("13");
        says("Columns B to D");
        press("Next");

        asks("What is the highest possible score of each task");
        press("Next");
        says("Type a number from 1 to 1000 for every task.");
        const inputs = screen.getAllByRole("textbox");
        expect(document.activeElement).toBe(inputs[0]);
        expect(screen.getByLabelText(/Ikalawa\s*Column C/)).toBe(inputs[1]);
        press("Use 100 for every task");
        expect(inputs.map(({ value }) => value)).toEqual(["100", "100", "100"]);
        fireEvent.change(inputs[0], { target: { value: "10" } });
        press("Next");

        asks("Which column is the term's grade");
        press("Next");
        says("Choose the column, or There isn't one.");
        choose("80");
        says("Column E");
        press("Next");
        expect(onDone).toHaveBeenCalledWith({
            Una: { ...ODD_ANSWERS, items: { 2: 10, 3: 100, 4: 100 } },
        });
    });

    it("goes back with the answers kept, and asks again after a change", () => {
        open(collegeSheets().slice(0, 1));
        expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
        press("Next");
        choose("Bautista, Ben");
        press("Next");
        press("Back");
        says("Row 5: Bautista, Ben");
        press("Back");
        asks("Which column has the students' names");
        // The names somewhere else: the rest starts again.
        fireEvent.click(within(grid()).getAllByRole("gridcell", { name: "10" })[0]);
        says("Column B");
        press("Next");
        says("Row 4");
    });

    it("takes last and first names in two columns", () => {
        const rows = ODD_ROWS.map(([code, ...rest], index) => [code, `N${index}`, ...rest]);
        open([{ name: "Una", rows }]);
        fireEvent.click(screen.getByRole("checkbox", { name: /two columns/ }));
        choose("M1");
        choose("N1");
        says("Columns A and B");
        fireEvent.click(screen.getByRole("checkbox", { name: /two columns/ }));
        says("Column A");
    });

    it("takes every column between two with Shift", () => {
        open([{ name: "Una", rows: ODD_ROWS }]);
        answerOdd();
        for (const cell of ["6", "12"]) choose(cell);
        fireEvent.click(within(grid()).getAllByRole("gridcell", { name: "30" })[0]);
        says("");
        choose("6");
        choose("80", { shiftKey: true });
        says("Columns B to E");
    });

    it("answers with a letter or a row number too, where it fits", () => {
        open([{ name: "Una", rows: ODD_ROWS }]);
        fireEvent.click(within(grid()).getByRole("rowheader", { name: "2" }));
        says("");
        fireEvent.click(within(grid()).getByRole("columnheader", { name: "A" }));
        says("Column A");
        press("Next");
        fireEvent.click(within(grid()).getByRole("columnheader", { name: /^C/ }));
        says("Row 2: M1");
        fireEvent.click(within(grid()).getByRole("rowheader", { name: /^3/ }));
        says("Row 3: M2");
    });

    it("says what is marked", () => {
        open(collegeSheets().slice(0, 1));
        const names = (role) =>
            within(grid())
                .getAllByRole(role)
                .map((item) => item.textContent);
        expect(names("rowheader")).toEqual(
            expect.arrayContaining(["3 Highest scores", "4 First student", "11 Last student"]),
        );
        expect(names("columnheader")).toEqual(expect.arrayContaining(["A, Names", "B, Score"]));
        expect(names("columnheader").some((text) => text.endsWith(", Grade"))).toBe(true);
    });

    it("works with the keyboard alone", () => {
        open([{ name: "Una", rows: ODD_ROWS }]);
        expect(document.activeElement.textContent).toBe("Mag-aaral");
        key("ArrowDown");
        expect(document.activeElement.textContent).toBe("M1");
        key("Enter");
        says("Column A");
        press("Next");
        // The focus goes to what the question starts from.
        expect(document.activeElement.textContent).toBe("M1");
        key("ArrowDown");
        key(" ");
        says("Row 3: M2");
        key("End", { ctrlKey: true });
        expect(document.activeElement.textContent).toBe("84");
    });

    it("uses the same answers for sheets with the same layout, when told to", () => {
        const sheets = ["Una", "Ikalawa", "Ikatlo"].map((name) => ({ name, rows: ODD_ROWS }));
        const { onDone } = open(sheets);
        answerOdd();
        press("Next");
        press("Use 100 for every task");
        press("Next");
        choose("80");
        press("Next");
        asks("Use this for Ikalawa and Ikatlo too");
        press("Back");
        asks("Which column is the term's grade");
        press("Next");
        press("Use it for them");
        expect(onDone).toHaveBeenLastCalledWith({
            Una: ODD_ANSWERS,
            Ikalawa: ODD_ANSWERS,
            Ikatlo: ODD_ANSWERS,
        });
        press("Only this sheet");
        expect(onDone).toHaveBeenLastCalledWith({ Una: ODD_ANSWERS });
    });

    it("can show things on another sheet, and keeps what was shown before", () => {
        const { onDone } = open(
            [
                { name: "Una", rows: ODD_ROWS },
                { name: "Iba", rows: [["Silid"], ...ODD_ROWS] },
            ],
            { Una: ODD_ANSWERS },
        );
        expect(screen.getByLabelText("Sheet").value).toBe("Una");
        says("Column A");
        fireEvent.change(screen.getByLabelText("Sheet"), { target: { value: "Iba" } });
        says("");
        answerOdd();
        press("Next");
        press("Use 100 for every task");
        press("Next");
        press("There isn't one");
        expect(onDone).toHaveBeenCalledWith({
            Una: ODD_ANSWERS,
            Iba: { ...ODD_ANSWERS, firstRow: 3, lastRow: 7, gradeColumns: [] },
        });
    });

    it("asks for a grade of each term when the sheet has several", () => {
        const rows = [
            [null, "Prelim", null, null, "Midterm"],
            ["Name", "Quiz 1", "Exam", "Grade", "Quiz 1", "Exam", "Grade"],
            ["Number of items", 10, 50, null, 10, 50],
            ...[4, 5, 6, 7].map((row) => [
                `Abad, Ana ${"ABCD"[row - 4]}.`,
                ...[row, 30 + row, `=B${row}/B$3*40+C${row}/C$3*60`],
                ...[row, 40 + row, `=E${row}/E$3*40+F${row}/F$3*60`],
            ]),
        ];
        open([{ name: "Record", rows, merges: ["B1:D1", "E1:G1"] }]);
        for (let count = 0; count < 5; count += 1) press("Next");
        expect(screen.getByText(/^Choose one for each term/)).toBeTruthy();
        says("Columns D and G");
    });

    it("closes without an answer", () => {
        const { onDone, onClose } = open([{ name: "Una", rows: ODD_ROWS }]);
        press("Close");
        expect(onClose).toHaveBeenCalled();
        expect(onDone).not.toHaveBeenCalled();
    });
});
