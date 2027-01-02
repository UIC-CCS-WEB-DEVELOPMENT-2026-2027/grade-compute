// @vitest-environment jsdom
// Making a class's rule from the file being imported, then going on with the import
// (spec/roles/professor.md §12, T-JM-226): the offer, the editor's ways back, and
// whether the class uses the rule. The file is chosen once.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { readRules } from "@/features/grade-rules/lib/readRules";
import { forgetImport } from "@/features/professor/import/lib/pendingImport";
import { ProfessorClassDetail } from "@/pages/professor/ProfessorClassDetail";
import { RuleDetailPage } from "@/pages/student/RuleDetailPage";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { STUDENTS, mastersSheets } from "@/test/classRecordFiles";
import { makeTermSheet } from "@/test/importFiles";
import { makeSpreadsheetFile, openTestFile } from "@/test/spreadsheetFile";
import { makeWorkbook } from "@/test/workbook";

setupBrowserTests();

const PROFESSOR = { ...TEST_STUDENT, id: 9, role: "professor" };
const LABS = {
    id: 7,
    ruleName: "Labs only",
    canEdit: true,
    criteria: [{ id: "labs", name: "Labs", weight: 1, children: [] }],
    effectiveMultipliers: { labs: 1 },
};
const QUIZZES = {
    ...LABS,
    criteria: [
        { id: "quizzes", name: "Quizzes", weight: 0.4, children: [] },
        { id: "exam", name: "Exam", weight: 0.6, children: [] },
    ],
    effectiveMultipliers: { quizzes: 0.4, exam: 0.6 },
};
const LAB = {
    id: 1,
    term: "prelim",
    criterionKey: "labs",
    sequenceNumber: 1,
    title: "Lab 1",
    maxScore: 50,
    updatedAt: "t1",
};
const CLASS = {
    id: 4,
    subjectCode: "QA203",
    subjectName: "Web Development",
    programSection: "BSIT-2A",
    semester: "first",
    academicYear: "2026-2027",
    units: 3,
    joinCode: "ABCD2345",
    studentCount: STUDENTS.length,
    gradingPeriods: "whole-course",
    rule: LABS,
    updatedAt: "t1",
    tasks: [],
    courseOutcomes: [],
};
const RECORD = "/professor/classes/4?tab=scores";
const MAKE = "Make a rule from this file";

// score: Lab 1's, for the first student.
async function renderApp({ rules = [LABS], schoolClass = {}, score = null, routes = {} } = {}) {
    let current = { ...CLASS, ...schoolClass };
    let saved = rules;
    const server = fakeApi({
        "GET /user": () => ({ data: PROFESSOR }),
        "GET /classes": () => ({ data: [current] }),
        "GET /classes/:id": () => ({ data: current }),
        "GET /classes/:id/former-students": () => ({
            data: { students: [], deletedAccounts: [] },
        }),
        "GET /classes/:id/score-changes": () => ({ data: [] }),
        "GET /classes/:id/students": () => ({
            data: STUDENTS.map((name, index) => ({
                id: 10 + index,
                name,
                grades: current.tasks.length
                    ? { prelim: { labs: [{ ...LAB, officialScore: index ? null : score }] } }
                    : {},
            })),
        }),
        "GET /rules": () => ({ data: saved }),
        "POST /rules": ({ body }) => {
            const rule = { ...body, id: 30, canEdit: true };
            saved = [...saved, rule];
            return { data: rule };
        },
        "PATCH /classes/:id": ({ body }) => {
            const rule = saved.find(({ id }) => id === body.computationRuleId);
            current = { ...current, rule, updatedAt: "t2" };
            return { data: current };
        },
        ...routes,
    });
    await loadSession({ force: true });
    const page = (element) => <RequireRole roles={["professor"]}>{element}</RequireRole>;
    const router = createMemoryRouter(
        [
            { path: "/professor/classes/:classId", element: page(<ProfessorClassDetail />) },
            { path: "/professor/rules/new", element: page(<RuleDetailPage key="new" isNew />) },
            { path: "/professor/rules/:ruleId", element: page(<RuleDetailPage />) },
            { path: "/professor/rules", element: <p>All rules page</p> },
        ],
        { initialEntries: [RECORD] },
    );
    render(<RouterProvider router={router} />);
    return { server, router, path: () => router.state.location.pathname };
}

const findDialog = () =>
    screen.findByRole("dialog", { name: /^Import from a file(Check|Choose)/ }, { timeout: 4000 });
const press = (name, area = screen) =>
    act(async () => fireEvent.click(area.getByRole("button", { name })));

async function importFile(file) {
    await screen.findByRole("grid", {}, { timeout: 4000 });
    await press("More");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Import from a file" }));
    const dialog = await findDialog();
    await act(async () => {
        fireEvent.change(within(dialog).getByLabelText("Choose a file"), {
            target: { files: [file] },
        });
    });
    await within(dialog).findByText("Check what was found");
    return dialog;
}

// From the class record to the rule editor, with the Master's file.
async function openEditor(options) {
    const app = await renderApp(options);
    const dialog = await importFile(await openTestFile("masters.xlsx"));
    await press(MAKE, within(dialog));
    await screen.findByRole("heading", { level: 1, name: "New rule" }, { timeout: 4000 });
    return app;
}
async function createRule(name = "From my file") {
    fireEvent.change(screen.getByLabelText("Rule name"), { target: { value: name } });
    await press("Create rule");
}
const findQuestion = () =>
    screen.findByRole("alertdialog", { name: "Use From my file for QA203 BSIT-2A?" });

// The question isn't opened by a button, so the import's title gets the focus back.
const expectTitleFocused = () =>
    waitFor(() => expect(document.activeElement.textContent).toMatch(/Check what was found$/));

// These go from screen to screen, so they have longer than one screen's tests.
describe("a rule for the class from the file being imported", { timeout: 15000 }, () => {
    it("is made, used, and the import goes on with the file chosen once", async () => {
        const { server, path } = await openEditor();
        expect(screen.getByText(/^Made from masters.xlsx/)).toBeTruthy();
        expect(screen.getByText(/go on with your import into QA203 BSIT-2A/)).toBeTruthy();
        await createRule();
        expect(path()).toBe("/professor/classes/4");
        const question = await findQuestion();
        // Nobody has a score yet, so nothing to warn about.
        expect(question.textContent).not.toContain("will be worked out");
        await press("Use this rule", within(question));
        const [{ body }] = server.callsTo("PATCH", "/classes/4");
        expect(body).toEqual({ computationRuleId: 30, updatedAt: "t1" });

        await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
        const dialog = await findDialog();
        await expectTitleFocused();
        expect(within(dialog).getByText("masters.xlsx")).toBeTruthy();
        expect(within(dialog).getByText("11 new, 4 renamed")).toBeTruthy();
        expect(within(dialog).getByText("7 of 7 grades match your file.")).toBeTruthy();
        expect(within(dialog).queryByRole("button", { name: MAKE })).toBeNull();
        await press("Put in the class record", within(dialog));
        expect(screen.getByRole("status", { name: "Sheet message" }).textContent).toMatch(
            /^Imported \d+ scores and 11 new tasks\./,
        );
    });

    it("can be kept apart from the class", async () => {
        const { server } = await openEditor();
        await createRule();
        await press("Keep the class's rule", within(await findQuestion()));
        expect(server.callsTo("PATCH", "/classes/4")).toHaveLength(0);
        const dialog = await findDialog();
        await expectTitleFocused();
        expect(within(dialog).getByText("masters.xlsx")).toBeTruthy();
        expect(within(dialog).getByRole("button", { name: MAKE })).toBeTruthy();
    });

    it("warns when the class has official scores", async () => {
        await openEditor({ schoolClass: { tasks: [LAB] }, score: 40 });
        await createRule();
        expect((await findQuestion()).textContent).toContain(
            `The grades of its ${STUDENTS.length} students will be worked out with From my file. Tasks under criteria the new rule doesn't have stay saved but don't count.`,
        );
    });

    it("says when the class was changed meanwhile, and can be chosen again", async () => {
        let tries = 0;
        const { server } = await openEditor({
            routes: {
                "PATCH /classes/:id": () => {
                    tries += 1;
                    const current = { ...CLASS, updatedAt: "t5" };
                    return tries === 1
                        ? { status: 409, data: { message: "Changed.", current } }
                        : { data: { ...current, updatedAt: "t6" } };
                },
            },
        });
        await createRule();
        await press("Use this rule", within(await findQuestion()));
        expect(
            await screen.findByText("This class was changed since you opened it. Choose again."),
        ).toBeTruthy();
        await press("Use this rule", within(await findQuestion()));
        expect(server.callsTo("PATCH", "/classes/4").map(({ body }) => body.updatedAt)).toEqual([
            "t1",
            "t5",
        ]);
        await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    });
});

describe("the class that comes back", { timeout: 15000 }, () => {
    it("has the rule at once, before the API says it again", async () => {
        let isSaved = false;
        await openEditor({
            routes: {
                "GET /classes/:id": () => (isSaved ? new Promise(() => {}) : { data: CLASS }),
                "PATCH /classes/:id": ({ body }) => {
                    isSaved = true;
                    const [{ rule }] = readRules(makeWorkbook(mastersSheets())).choices;
                    const saved = { ...rule, id: body.computationRuleId, ruleName: "From my file" };
                    return { data: { ...CLASS, rule: saved, updatedAt: "t2" } };
                },
            },
        });
        await createRule();
        await press("Use this rule", within(await findQuestion()));
        await expectTitleFocused();
        expect(within(await findDialog()).getByText("11 new, 4 renamed")).toBeTruthy();
    });

    it("isn't asked about the rule when its only term was finalized meanwhile", async () => {
        let termGrades = {};
        const { path } = await openEditor({
            routes: { "GET /classes/:id": () => ({ data: { ...CLASS, termGrades } }) },
        });
        termGrades = { prelim: { gradeStatus: "finalized" } };
        await createRule();
        expect(path()).toBe("/professor/classes/4");
        const dialog = await findDialog();
        expect(await within(dialog).findByText("Finalized, so it isn't imported.")).toBeTruthy();
        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(
            within(dialog).getByRole("button", { name: "Put in the class record" }).disabled,
        ).toBe(true);
    });
});

describe("leaving the editor without a rule", { timeout: 15000 }, () => {
    it.each([
        [
            "its link",
            () => fireEvent.click(screen.getByRole("link", { name: "Back to the import" })),
        ],
        ["the browser's Back button", ({ router }) => router.navigate(-1)],
    ])("comes back to the import with %s", async (_, leave) => {
        const app = await openEditor();
        await act(async () => leave(app));
        expect(app.path()).toBe("/professor/classes/4");
        const dialog = await findDialog();
        expect(within(dialog).getByText("masters.xlsx")).toBeTruthy();
        expect(screen.queryByRole("alertdialog")).toBeNull();
        // Once the import is left, nothing is kept.
        await press("Cancel", within(dialog));
        await press("Leave", within(screen.getByRole("alertdialog")));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        await press("More");
        fireEvent.click(await screen.findByRole("menuitem", { name: "Import from a file" }));
        expect((await findDialog()).textContent).toContain("Choose the file");
        await press("Cancel", within(await findDialog()));
        await act(async () => app.router.navigate("/professor/rules"));
        await act(async () => app.router.navigate(-1));
        await screen.findByRole("grid", {}, { timeout: 4000 });
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("makes an ordinary rule once the file is forgotten, as after a reload", async () => {
        const { router, path } = await openEditor();
        const { state } = router.state.location;
        forgetImport();
        await act(async () => router.navigate("/professor/rules"));
        await act(async () => router.navigate("/professor/rules/new", { state }));
        expect(screen.getByRole("link", { name: "All rules" })).toBeTruthy();
        expect(screen.getByText(/^Made from masters.xlsx/)).toBeTruthy();
        await createRule();
        expect(path()).toBe("/professor/rules/30");
    });
});

describe("the offer", () => {
    it("is a saved rule when one already gives the same grades", async () => {
        const [{ rule }] = readRules(makeWorkbook(mastersSheets())).choices;
        const mine = { ...rule, id: 30, ruleName: "From my file", canEdit: true };
        const template = { ...mine, id: 31, ruleName: "A template", canEdit: false };
        const { server, path } = await renderApp({ rules: [LABS, template, mine] });
        const dialog = await importFile(await openTestFile("masters.xlsx"));
        await press(MAKE, within(dialog));
        expect(
            await screen.findByText("From my file already gives the same grades as this file."),
        ).toBeTruthy();
        await press("Choose it");
        await press("Use this rule", within(await findQuestion()));
        expect(path()).toBe("/professor/classes/4");
        expect(server.callsTo("PATCH", "/classes/4")[0].body.computationRuleId).toBe(30);
        expect(within(await findDialog()).getByText("11 new, 4 renamed")).toBeTruthy();
    });

    it("asks which sheet to follow when they are graded differently", async () => {
        const makeSheet = (name, labs) => ({
            name,
            rows: [
                ["Name", "Lab 1", "Recitation 1", "Grade"],
                ["Number of items", 20, 50, null],
                ...STUDENTS.map((student, index) => [
                    student,
                    10 + index,
                    30 + index,
                    `=B${index + 3}/20*${labs}+C${index + 3}/50*${100 - labs}`,
                ]),
            ],
        });
        const gradingPeriods = "prelim-midterm-finals";
        await renderApp({ schoolClass: { gradingPeriods } });
        const sheets = [makeSheet("Prelim", 40), makeSheet("Midterm", 70)];
        const dialog = await importFile(makeSpreadsheetFile("mine.xlsx", sheets));
        await press(MAKE, within(dialog));
        const choice = await screen.findByRole("dialog", { name: /Make a rule from this file/ });
        expect(within(choice).getByText(/Your sheets are graded differently/)).toBeTruthy();
        expect(within(choice).getByRole("button", { name: "Continue" }).disabled).toBe(true);
        fireEvent.click(within(choice).getAllByRole("radio")[1]);
        await press("Continue", within(choice));
        await screen.findByRole("heading", { level: 1, name: "New rule" }, { timeout: 4000 });
        expect(screen.getByText(/Grade = 0\.70 × Lab/)).toBeTruthy();
    });

    it("says so when the file's criteria don't fit a rule", async () => {
        // Nine groups in one level, where a rule holds eight.
        const groups = [..."ABCDEFGHI"].map((name) => `Part ${name}`);
        const rows = STUDENTS.map((student, index) => [
            student,
            ...groups.map((_, at) => 4 + ((index + at) % 6)),
            `=SUM(B${index + 3}:J${index + 3})/90*100`,
        ]);
        await renderApp();
        const dialog = await importFile(
            makeSpreadsheetFile("nine.xlsx", [
                {
                    name: "Record",
                    rows: [
                        ["Name", ...groups, "Grade"],
                        ["Number of items", ...groups.map(() => 10)],
                        ...rows,
                    ],
                },
            ]),
        );
        await press(MAKE, within(dialog));
        expect(
            await screen.findByText(
                "The criteria in this file couldn't be worked out from its headings. Make the rule on Grade Rules, then choose it in Class settings.",
            ),
        ).toBeTruthy();
    });

    it("is there too when it isn't clear where the tasks go", async () => {
        await renderApp({ schoolClass: { rule: QUIZZES } });
        const groups = [
            ["Recitation", [["Week 1", 10]]],
            ["Exam", [["Exam", 50]]],
        ];
        const rows = STUDENTS.map((name) => [name, [5, 6]]);
        const file = makeSpreadsheetFile("mine.xlsx", [makeTermSheet("Prelim", groups, rows)]);
        const dialog = await importFile(file);
        expect(
            within(dialog).getByText(
                "It isn't clear where Recitation goes in your class's rule. You can choose that with the conflicts.",
            ),
        ).toBeTruthy();
        expect(within(dialog).getByRole("button", { name: MAKE })).toBeTruthy();
    });

    it.each([
        ["has no place for some tasks", LABS, "Labs", /has no place for Recitation/],
        ["has no clear place for them", QUIZZES, "Exam", /It isn't clear where Recitation goes/],
    ])("says why there is none while a term is finalized and the rule %s", async (...given) => {
        const [, rule, group, words] = given;
        await renderApp({
            schoolClass: {
                rule,
                gradingPeriods: "prelim-midterm-finals",
                termGrades: { prelim: { gradeStatus: "finalized" } },
            },
        });
        const groups = [
            [group, [["Lab 1", 10]]],
            ["Recitation", [["Week 1", 10]]],
        ];
        const rows = STUDENTS.map((name) => [name, [5, 6]]);
        const file = makeSpreadsheetFile("mine.xlsx", [makeTermSheet("Midterm", groups, rows)]);
        const dialog = await importFile(file);
        expect(within(dialog).getByText(words)).toBeTruthy();
        expect(
            within(dialog).getByText(
                "Prelim is finalized, so this class's rule can't be changed. Reopen it first.",
            ),
        ).toBeTruthy();
        expect(within(dialog).queryByRole("button", { name: MAKE })).toBeNull();
    });

    it("isn't there when every task has its place", async () => {
        await renderApp();
        const rows = STUDENTS.map((name) => [name, [5, 6]]);
        const groups = [
            [
                "Labs",
                [
                    ["Lab 1", 10],
                    ["Lab 2", 10],
                ],
            ],
        ];
        const file = makeSpreadsheetFile("mine.xlsx", [makeTermSheet("Prelim", groups, rows)]);
        const dialog = await importFile(file);
        expect(within(dialog).queryByRole("button", { name: MAKE })).toBeNull();
    });
});
