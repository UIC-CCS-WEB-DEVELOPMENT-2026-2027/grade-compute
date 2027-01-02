// @vitest-environment jsdom
// "Make a rule from a file" (spec/roles/professor.md §12, T-JM-224): the file,
// what was found in it, the questions it asks, and the editor it opens.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { DEFAULT_RULE_SETTINGS } from "@/lib/ruleSettings";
import { GradeRules } from "@/pages/student/GradeRules";
import { RuleDetailPage } from "@/pages/student/RuleDetailPage";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { makeApiRules } from "@/test/apiFixtures";
import { setupBrowserTests } from "@/test/browser";
import { STUDENTS, makeCodeRows, mastersSheets } from "@/test/classRecordFiles";
import { makeSpreadsheetFile, openTestFile } from "@/test/spreadsheetFile";

setupBrowserTests();

async function renderRules({ rules = makeApiRules(), role = "professor" } = {}) {
    const server = fakeApi({
        "GET /user": () => ({ data: { ...TEST_STUDENT, role } }),
        "GET /rules": () => ({ data: rules }),
        "POST /rules": ({ body }) => ({
            status: 201,
            data: { data: { ...rules[0], ...body, id: 77 } },
        }),
    });
    await loadSession({ force: true });
    const home = role === "professor" ? "/professor/rules" : "/student/rules";
    const guarded = (page) => <RequireRole roles={[role]}>{page}</RequireRole>;
    render(
        <MemoryRouter initialEntries={[home]}>
            <Routes>
                <Route path={home} element={guarded(<GradeRules />)} />
                <Route path={`${home}/new`} element={guarded(<RuleDetailPage isNew />)} />
                <Route path={`${home}/:ruleId`} element={guarded(<RuleDetailPage />)} />
            </Routes>
        </MemoryRouter>,
    );
    await screen.findByRole("heading", { name: "Grade computation rules" });
    return server;
}

// Opens the dialog and chooses a file in it.
async function choose(file) {
    fireEvent.click(await screen.findByRole("button", { name: "Make a rule from a file" }));
    await act(async () => {
        fireEvent.change(screen.getByLabelText("Choose a file"), { target: { files: [file] } });
    });
}

const press = (name) => fireEvent.click(screen.getByRole("button", { name }));

// A sheet with two quizzes and an exam, and a grade worked out from them.
const makeSheet = (name, quizzes, more = {}) => ({
    name,
    merges: ["B1:C1"],
    rows: [
        [null, "Quizzes", null, "Exam"],
        ["Name", "Quiz 1", "Quiz 2", "Score", "Grade"],
        ["Number of items", 10, 20, 60],
        ...STUDENTS.map((student, index) => {
            const row = index + 4;
            const mean = `(B${row}/B$3+C${row}/C$3)/2*${quizzes}+D${row}/D$3*${100 - quizzes}`;
            return [student, 5 + (index % 5), 11 + index, 30 + index * 3, `=${mean}`];
        }),
    ],
    ...more,
});

describe("Make a rule from a file", () => {
    it("is only for professors", async () => {
        await renderRules({ role: "student" });
        expect(await screen.findByRole("link", { name: "+ New rule" })).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Make a rule from a file" })).toBeNull();
    });

    it("says how to get a file from Google Sheets", async () => {
        await renderRules();
        fireEvent.click(screen.getByRole("button", { name: "Make a rule from a file" }));
        const input = screen.getByLabelText("Choose a file");
        expect(document.getElementById(input.getAttribute("aria-describedby")).textContent).toBe(
            "An Excel file (.xlsx), up to 5 MB. In Google Sheets, choose File, Download, Microsoft Excel (.xlsx).",
        );
        expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    });

    const big = new File(["x"], "big.xlsx");
    Object.defineProperty(big, "size", { value: 5 * 1024 * 1024 + 1 });
    it.each([
        [
            "an old .xls",
            openTestFile("old.xls"),
            "This is an older Excel file. Open it and save it as .xlsx, then try again.",
        ],
        [
            "a locked file",
            openTestFile("locked.xlsx"),
            "This file is locked with a password. Remove the password, then try again.",
        ],
        [
            "something else",
            new File(["Name,Quiz\nAna,5"], "scores.csv"),
            "This file couldn't be opened. Check that it's an .xlsx file.",
        ],
        [
            "a file without a class record",
            makeSpreadsheetFile("notes.xlsx", [{ name: "Notes", rows: [["Nothing here"]] }]),
            "We couldn't find the students and scores in this file.",
        ],
        [
            "a file that is too big",
            big,
            "This file is too big. Remove pictures or extra sheets, then try again.",
        ],
    ])("says what to do about %s", async (_, file, message) => {
        await renderRules();
        await choose(file);
        const alert = await screen.findByRole("alert");
        expect(alert.textContent).toBe(message);
        const input = screen.getByLabelText(/^Choose (a|another) file$/);
        expect(input.getAttribute("aria-describedby").split(" ")).toContain(alert.id);
        expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
        // There is nothing to show in any of these, also once everything has loaded.
        await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
        expect(screen.queryByRole("grid")).toBeNull();
    });

    it("shows what it found, then opens a new rule that isn't saved", async () => {
        const server = await renderRules();
        await choose(openTestFile("masters.xlsx"));
        expect(await screen.findByText("Found in this file")).toBeTruthy();
        expect(screen.getByText(/11 tasks, 8 students/)).toBeTruthy();
        press("Continue");

        expect(await screen.findByRole("heading", { name: "New rule" })).toBeTruthy();
        expect(
            screen.getByText("Made from masters.xlsx. It gives the same grades as your file."),
        ).toBeTruthy();
        // A heading of 116 characters, cut at its colon, is marked; no other is.
        expect(screen.getAllByText("Shortened from your file.")).toHaveLength(1);
        expect(screen.queryByText("Not in your file. Check this.")).toBeNull();
        expect(screen.getByLabelText("Base").value).toBe("40");
        expect(screen.getByLabelText("Passing grade").value).toBe("85");
        expect(server.callsTo("POST", "/rules")).toHaveLength(0);

        fireEvent.change(screen.getByLabelText(/^Rule name/), { target: { value: "Master's" } });
        await act(async () => press("Create rule"));
        const [{ body }] = server.callsTo("POST", "/rules");
        expect(body.ruleName).toBe("Master's");
        expect(body.criteria.map(({ name, weight }) => [name, weight])).toEqual([
            ["Teaching-Learning Activities", 0.3],
            ["Assessment Tasks", 0.4],
            ["Midterm Exam", 0.15],
            ["Finals Exam", 0.15],
        ]);
        expect(body.settings).toMatchObject({
            conversion: "linear",
            conversionBase: 40,
            emptyTasks: "zero",
            rounding: "whole",
            passingGrade: 85,
        });
        expect(body.settings.gradeScale).toHaveLength(11);
    });

    it("marks each setting the file doesn't show", async () => {
        await renderRules();
        await choose(makeSpreadsheetFile("mine.xlsx", [makeSheet("Record", 40)]));
        await screen.findByText("Found in this file");
        press("Continue");
        const mark = await screen.findByText("Not in your file. Check this.");
        expect(mark.parentElement.textContent).toMatch(/^Passing grade/);
    });

    it("can save a rule whose settings are all the usual ones", async () => {
        const sheet = makeSheet("Record", 40);
        sheet.rows[0] = [null, "Quizzes (40%)", null, "Exam (60%)"];
        sheet.rows[2][2] = 30;
        sheet.rows.slice(3).forEach((cells) => {
            const [, first, second, exam] = cells;
            const mean = ((first / 10 + second / 30) / 2) * 40 + (exam / 60) * 60;
            cells[4] = Math.round(mean * 100) / 100;
        });
        const server = await renderRules();
        await choose(makeSpreadsheetFile("typed.xlsx", [sheet]));
        await screen.findByText("Found in this file");
        press("Continue");
        expect(
            await screen.findByText(
                "Made from typed.xlsx. Its grades are typed, not calculated, so the weights come from its headings. It gives the grade in your file for 8 of 8 students.",
            ),
        ).toBeTruthy();
        // It is something to save before anything is typed.
        expect(screen.getByRole("button", { name: "Create rule" })).toBeTruthy();
        fireEvent.change(screen.getByLabelText(/^Rule name/), { target: { value: "Typed" } });
        await act(async () => press("Create rule"));
        expect(server.callsTo("POST", "/rules")[0].body.settings).toEqual(DEFAULT_RULE_SETTINGS);
    });

    it("says what it isn't sure of, and which sheets it didn't use", async () => {
        const sheet = makeSheet("Record", 40);
        sheet.rows[2] = ["", null, null, null];
        sheet.rows.slice(3).forEach((cells, index) => {
            cells[4] = 80 + index;
        });
        await renderRules();
        await choose(
            makeSpreadsheetFile("mine.xlsx", [sheet, { name: "Notes", rows: [["Hello"]] }]),
        );
        await screen.findByText("Found in this file");
        expect(screen.getByText(/^Not sure .*where the highest scores are.*\.$/)).toBeTruthy();
        expect(screen.getByText("Not used: Notes.")).toBeTruthy();
    });

    it("asks which sheet to follow when they are graded differently", async () => {
        await renderRules();
        await choose(
            makeSpreadsheetFile("terms.xlsx", [
                makeSheet("Prelim", 40),
                makeSheet("Midterm", 40),
                makeSheet("Finals", 50),
            ]),
        );
        const group = await screen.findByRole("radiogroup", {
            name: "Your sheets are graded differently. Which one should the rule follow?",
        });
        // Nothing is chosen for the professor.
        const [first, second] = within(group).getAllByRole("radio");
        expect([first, second].map((radio) => radio.getAttribute("aria-checked"))).toEqual([
            "false",
            "false",
        ]);
        expect(screen.getByRole("button", { name: "Continue" }).disabled).toBe(true);
        expect(group.textContent).toBe(
            "Prelim and MidtermQuizzes 40%, Exam 60%FinalsQuizzes 50%, Exam 50%",
        );
        fireEvent.click(second);
        press("Continue");
        expect(await screen.findByText(/Grade = 0\.50 × Quizzes \+ 0\.50 × Exam/)).toBeTruthy();
    });

    const fits = {
        ...makeApiRules()[0],
        id: 9,
        ruleName: "My usual rule",
        criteria: [
            { id: "Q", name: "Quizzes", weight: 0.4, children: [] },
            { id: "E", name: "Exam", weight: 0.6, children: [] },
        ],
        effectiveMultipliers: { Q: 0.4, E: 0.6 },
        settings: { emptyTasks: "zero" },
    };
    it.each([
        ["Open it", "My usual rule"],
        ["Make a new one", "New rule"],
    ])("offers a rule that already fits: %s", async (button, heading) => {
        await renderRules({ rules: [...makeApiRules(), fits] });
        await choose(makeSpreadsheetFile("mine.xlsx", [makeSheet("Record", 40)]));
        expect(
            await screen.findByText("My usual rule already gives the same grades as this file."),
        ).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
        press(button);
        expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeTruthy();
    });

    it("says so when a file's criteria don't fit a rule", async () => {
        // Nine groups in one level, where a rule holds eight.
        const groups = ["A", "B", "C", "D", "E", "F", "G", "H", "I"].map((name) => `Part ${name}`);
        await renderRules();
        await choose(
            makeSpreadsheetFile("nine.xlsx", [
                {
                    name: "Record",
                    rows: [
                        ["Name", ...groups, "Grade"],
                        ["Number of items", ...groups.map(() => 10)],
                        ...STUDENTS.map((student, index) => [
                            student,
                            ...groups.map((_, at) => 4 + ((index + at) % 6)),
                            `=SUM(B${index + 3}:J${index + 3})/90*100`,
                        ]),
                    ],
                },
            ]),
        );
        expect((await screen.findByRole("alert")).textContent).toBe(
            "The criteria in this file couldn't be worked out from its headings. Choose New rule to make the rule yourself.",
        );
        expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    });

    it("asks where things are when nothing is found, and makes the rule from that", async () => {
        await renderRules();
        const rows = makeCodeRows(12);
        await choose(makeSpreadsheetFile("codes.xlsx", [{ name: "Una", rows }]));
        const map = await screen.findByRole("dialog", { name: /Which column has/ });
        fireEvent.click(within(map).getByRole("button", { name: "Close" }));

        // Closed without an answer: it says so, and can be opened again.
        expect((await screen.findByRole("alert")).textContent).toBe(
            "We couldn't find the students and scores in this file.",
        );
        expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
        await waitFor(() =>
            expect(document.activeElement.textContent).toBe("Show where things are"),
        );
        press("Show where things are");
        fireEvent.click(await screen.findByRole("gridcell", { name: "M1" }));
        for (let count = 0; count < 3; count += 1) press("Next");
        press("There isn't one");
        press("Next");
        press("Use 100 for every task");
        press("Next");
        fireEvent.click(screen.getByRole("gridcell", { name: "80" }));
        press("Next");

        expect(await screen.findByText(/3 tasks, 12 students/)).toBeTruthy();
        expect(screen.queryByRole("alert")).toBeNull();
        press("Continue");
        await screen.findByRole("heading", { level: 1, name: "New rule" });
        for (const name of ["Una", "Ikalawa", "Ikatlo"]) {
            expect(screen.getAllByText(name).length).toBeGreaterThan(0);
        }
    });

    it("lets the professor correct what was found", async () => {
        await renderRules();
        await choose(makeSpreadsheetFile("record.xlsx", [makeSheet("Prelim", 40)]));
        expect(await screen.findByText(/3 tasks, 8 students/)).toBeTruthy();
        press("Something wrong? Show where things are");
        await screen.findByRole("dialog", { name: /Which column has/ });
        press("Next");
        press("Next");
        fireEvent.click(screen.getByRole("gridcell", { name: STUDENTS[5] }));
        for (let count = 0; count < 4; count += 1) press("Next");
        expect(await screen.findByText(/3 tasks, 6 students/)).toBeTruthy();
    });

    it("reads another file in place of the first", async () => {
        await renderRules();
        await choose(openTestFile("old.xls"));
        await screen.findByRole("alert");
        await act(async () => {
            fireEvent.change(screen.getByLabelText("Choose a file"), {
                target: { files: [makeSpreadsheetFile("second.xlsx", mastersSheets())] },
            });
        });
        await screen.findByText("Found in this file");
        expect(screen.queryByRole("alert")).toBeNull();
        expect(screen.getByText("second.xlsx")).toBeTruthy();
        expect(screen.getByLabelText("Choose another file")).toBeTruthy();
    });
});

describe("when the file reader can't be downloaded", () => {
    it("says to check the connection", async () => {
        vi.resetModules();
        vi.doMock("@/features/grade-rules/lib/readRuleFile", () => {
            throw new Error("Failed to fetch dynamically imported module");
        });
        await renderRules();
        await choose(openTestFile("masters.xlsx"));
        await waitFor(() =>
            expect(screen.getByRole("alert").textContent).toBe(
                "CompUGrade can't be reached. Check your connection and try again.",
            ),
        );
        vi.doUnmock("@/features/grade-rules/lib/readRuleFile");
    });
});
