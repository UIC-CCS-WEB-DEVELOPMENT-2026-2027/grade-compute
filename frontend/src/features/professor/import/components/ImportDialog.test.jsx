// @vitest-environment jsdom
// "Import from a file" (spec/roles/professor.md §12, T-JM-225): the file, what
// was found, one conflict at a time, and what goes into the class record. Its
// matching is tested in ../lib/, and what the record does with it in
// ClassRecord.import.test.jsx.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ImportDialog } from "@/features/professor/import/components/ImportDialog";
import { NO_CHOICES } from "@/features/professor/import/lib/matchFile";
import { buildRuleMath, createTree } from "@/lib/rules";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser";
import { makeImportClass } from "@/test/importClass";
import { addAttendance, makeTermSheet } from "@/test/importFiles";
import { makeSpreadsheetFile, openTestFile } from "@/test/spreadsheetFile";
import { makeWorkbook } from "@/test/workbook";

setupBrowserTests();

const RULE = buildRuleMath(
    createTree([
        { name: "Quizzes", weight: 40 },
        { name: "Exam", weight: 60 },
    ]),
);
const [QUIZZES, EXAM] = RULE.criteria.map(({ id }) => id);
const GROUPS = [
    [
        "Quizzes",
        [
            ["Quiz 1", 10],
            ["Quiz 2", 20],
        ],
    ],
    ["Exam", [["Exam", 50]]],
];
const ROWS = [
    ["Santos, Ana", [9, 18, 45]],
    ["Cruz, Ben", [8, 15, 40]],
];
const TASKS = [
    { id: 1, title: "Quiz 1", term: "prelim", criterionKey: QUIZZES, maxScore: 10 },
    { id: 2, title: "Quiz 2", term: "prelim", criterionKey: QUIZZES, maxScore: 20 },
    { id: 3, title: "Exam", term: "prelim", criterionKey: EXAM, maxScore: 50 },
];
const sheet = (name = "Prelim", rows = ROWS, groups = GROUPS) => makeTermSheet(name, groups, rows);
const makeFile = (...sheets) => makeSpreadsheetFile("record.xlsx", sheets);

function renderDialog({
    former = [],
    reviewTerms = [],
    changes = [],
    held = null,
    ...classOptions
} = {}) {
    fakeApi({
        "GET /classes/:id/former-students": () => ({
            data: { students: former, deletedAccounts: [] },
        }),
    });
    const schoolClass = makeImportClass({
        rule: RULE,
        students: ["Ana Santos", "Ben Cruz"],
        ...classOptions,
    });
    const onImport = vi.fn();
    const onClose = vi.fn();
    render(
        <ImportDialog
            schoolClass={{ id: 4, ...schoolClass, reviewTerms }}
            changes={changes}
            onImport={onImport}
            onClose={onClose}
            held={held}
        />,
    );
    return { onImport, onClose };
}

async function choose(file) {
    await act(async () => {
        fireEvent.change(screen.getByLabelText(/^Choose (a|another) file$/), {
            target: { files: [file] },
        });
    });
    await waitFor(() => expect(screen.queryByText("Reading the file…")).toBeNull());
}
const isChosen = (radio) => radio.getAttribute("aria-checked") === "true";
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const pick = (name) => fireEvent.click(screen.getByRole("radio", { name }));
const title = () => screen.getByRole("dialog").querySelector("h2").textContent;
const section = (name) => screen.getByRole("heading", { level: 3, name }).closest("section");
const PUT_IN = "Put in the class record";

describe("the file", () => {
    it("asks for one, and says what it will do", () => {
        renderDialog();
        expect(title()).toContain("Choose the file");
        expect(screen.getByText(/The file stays on your computer\./)).toBeTruthy();
        expect(screen.queryByRole("button", { name: PUT_IN })).toBeNull();
    });

    it("says why a file can't be read, and closes without asking", async () => {
        const { onClose } = renderDialog();
        await choose(openTestFile("old.xls"));
        expect(screen.getByText(/older Excel file/)).toBeTruthy();
        expect(title()).toContain("Choose the file");
        press("Cancel");
        expect(onClose).toHaveBeenCalled();
    });

    it("asks where things are in a file with nothing it knows", async () => {
        renderDialog();
        await choose(openTestFile("codes.xlsx"));
        expect(screen.getByRole("dialog", { name: /Show where things are/ })).toBeTruthy();
    });
});

// After making a rule from it (T-JM-226).
it("goes on with an import as it was left, with what was shown and chosen", () => {
    const { rows } = sheet("Scores");
    renderDialog({
        held: {
            name: "record.xlsx",
            workbook: makeWorkbook([{ name: "Scores", rows }]),
            // Only the first student.
            shown: {
                Scores: {
                    nameColumns: [1],
                    firstRow: 4,
                    lastRow: 4,
                    itemsRow: 3,
                    taskColumns: [2, 3, 4],
                    gradeColumns: [],
                },
            },
            choices: { ...NO_CHOICES, terms: { "Scores#0": "finals" } },
        },
    });
    expect(title()).toContain("Check what was found");
    expect(screen.getByText("record.xlsx")).toBeTruthy();
    expect(screen.getByLabelText("Scores").value).toBe("finals");
    expect(within(section("Students")).getByText("1 matched")).toBeTruthy();
});

describe("what was found", () => {
    it("counts the tasks, the students and the scores, and puts them in as they are", async () => {
        const { onImport } = renderDialog({ former: [{ id: 9, name: "Dino Diaz" }] });
        await choose(
            makeFile(
                sheet("Prelim", [...ROWS, ["Diaz, Dino", [1, 1, 1]], ["Lim, Ella", [2, 2, 2]]]),
            ),
        );
        expect(title()).toContain("Check what was found");
        expect(within(section("Tasks")).getByText("3 new")).toBeTruthy();
        expect(
            within(section("Students")).getByText(
                "2 matched, 1 hasn't joined, 1 no longer in this class",
            ),
        ).toBeTruthy();
        expect(within(section("Scores")).getByText("6 new")).toBeTruthy();
        expect(screen.getByText("This file has no grades to compare.")).toBeTruthy();
        press("See all students");
        expect(screen.getByText("Lim, Ella")).toBeTruthy();

        expect(screen.getByText("This adds 6 scores and 3 new tasks.")).toBeTruthy();
        press(PUT_IN);
        const [{ edits, counts, terms }] = onImport.mock.calls[0];
        expect(counts).toMatchObject({ scores: 6, newTasks: 3, changedTasks: 0 });
        expect(terms).toEqual(["prelim"]);
        expect(edits.scores["901:new-3"]).toBe("45");
    });

    it("has nothing to put in when everything is in the class already", async () => {
        renderDialog({
            tasks: TASKS,
            scores: { "901:1": 9, "901:2": 18, "901:3": 45, "902:1": 8, "902:2": 15, "902:3": 40 },
        });
        await choose(makeFile(sheet()));
        expect(screen.getByText("Nothing to import: this file matches your class.")).toBeTruthy();
        expect(screen.getByRole("button", { name: PUT_IN }).disabled).toBe(true);
    });

    it("asks for the term of a sheet that doesn't say it, and lets one be left out", async () => {
        const { onImport } = renderDialog();
        await choose(makeFile(sheet("Scores"), sheet("Midterm")));
        expect(screen.getByText("Choose a term for each sheet, or Don't import.")).toBeTruthy();
        expect(screen.getByRole("button", { name: PUT_IN }).disabled).toBe(true);
        const list = screen.getByLabelText("Scores");
        expect(list.getAttribute("aria-invalid")).toBe("true");
        // Midterm is taken.
        expect(within(list).getByRole("option", { name: "Midterm" }).disabled).toBe(true);
        fireEvent.change(list, { target: { value: "finals" } });
        expect(within(section("Tasks")).getByText("6 new")).toBeTruthy();
        fireEvent.change(screen.getByLabelText("Midterm"), { target: { value: "none" } });
        press(PUT_IN);
        expect(onImport.mock.calls[0][0].terms).toEqual(["finals"]);
    });

    it("starts again with another file", async () => {
        renderDialog();
        await choose(makeFile(sheet("Prelim"), sheet("Midterm")));
        fireEvent.change(screen.getByLabelText("Midterm"), { target: { value: "none" } });
        expect(within(section("Tasks")).getByText("3 new")).toBeTruthy();
        await choose(makeFile(sheet("Prelim"), sheet("Midterm")));
        expect(screen.getByLabelText("Midterm").value).toBe("midterm");
        expect(within(section("Tasks")).getByText("6 new")).toBeTruthy();
    });

    it("leaves a finalized term alone, and warns about one under review", async () => {
        const { onImport } = renderDialog({ closedTerms: ["prelim"], reviewTerms: ["midterm"] });
        await choose(makeFile(sheet("Prelim"), sheet("Midterm")));
        expect(screen.getByText("Finalized, so it isn't imported.")).toBeTruthy();
        expect(
            screen.getByText("Students see each change to a score they already had."),
        ).toBeTruthy();
        press(PUT_IN);
        expect(onImport.mock.calls[0][0].terms).toEqual(["midterm"]);
    });

    it("adds tasks with no scores only when they are ticked", async () => {
        const { onImport } = renderDialog();
        await choose(
            makeFile(
                sheet("Prelim", [
                    ["Santos, Ana", [9, null, null]],
                    ["Cruz, Ben", [8, null, null]],
                ]),
            ),
        );
        expect(within(section("Tasks")).getByText("1 new")).toBeTruthy();
        fireEvent.click(screen.getByRole("checkbox", { name: "All 2" }));
        expect(within(section("Tasks")).getByText("3 new")).toBeTruthy();
        fireEvent.click(screen.getByRole("checkbox", { name: "Quiz 2" }));
        expect(isChosen(screen.getByRole("checkbox", { name: "All 2" }))).toBe(false);
        press(PUT_IN);
        const { edits } = onImport.mock.calls[0][0];
        expect(Object.values(edits.tasks).map((task) => task.title)).toEqual(["Quiz 1", "Exam"]);
    });

    it("says what empty tasks do in a rule that counts them as 0", async () => {
        renderDialog({ rule: { ...RULE, settings: { emptyTasks: "zero" } } });
        await choose(
            makeFile(
                sheet("Prelim", [
                    ["Santos, Ana", [9, null, 40]],
                    ["Cruz, Ben", [8, null, 35]],
                ]),
            ),
        );
        expect(
            screen.getByText(
                /Tasks with no score count as 0, so adding these lowers every student's grade until they have scores\./,
            ),
        ).toBeTruthy();
    });

    it("names the groups the rule has no place for, and the rows with no name", async () => {
        const groups = [...GROUPS, ["Attitude", [["Conduct", 5]]]];
        renderDialog();
        await choose(
            makeFile(
                sheet(
                    "Prelim",
                    [
                        ["Santos, Ana", [9, 18, 45, 5]],
                        [null, [8, 15, 40, 4]],
                        ["Cruz, Ben", [8, 15, 40, 4]],
                    ],
                    groups,
                ),
            ),
        );
        expect(
            screen.getByText("Your class's rule has no place for Attitude, so it isn't imported."),
        ).toBeTruthy();
        expect(screen.getByText("Row 5 in Prelim has scores but no name.")).toBeTruthy();
    });

    it("stops at more than 100 new tasks", async () => {
        const many = Array.from({ length: 60 }, (_, index) => [`Quiz ${index + 1}`, 10]);
        const groups = [["Quizzes", many], GROUPS[1]];
        const scores = [...many.map(() => 5), 40];
        const rows = [
            ["Santos, Ana", scores],
            ["Cruz, Ben", scores],
        ];
        renderDialog();
        await choose(makeFile(sheet("Prelim", rows, groups), sheet("Midterm", rows, groups)));
        expect(
            screen.getByText("One import can add up to 100 tasks. Import one term at a time."),
        ).toBeTruthy();
        expect(screen.getByRole("button", { name: PUT_IN }).disabled).toBe(true);
        fireEvent.change(screen.getByLabelText("Midterm"), { target: { value: "none" } });
        expect(screen.getByRole("button", { name: PUT_IN }).disabled).toBe(false);
    });
});

describe("the conflicts", () => {
    // Quiz 1 has other scores in the class for both, and Ben's Exam is too high.
    async function openConflicts(options) {
        const made = renderDialog({
            tasks: TASKS,
            scores: { "901:1": 7, "902:1": 6 },
            ...options,
        });
        await choose(
            makeFile(
                sheet("Prelim", [
                    ["Santos, Ana", [9, 18, 45]],
                    ["Cruz, Ben", [8, 15, 52]],
                ]),
            ),
        );
        expect(screen.getByText("3 conflicts need your choice: 3 scores.")).toBeTruthy();
        expect(screen.queryByRole("button", { name: PUT_IN })).toBeNull();
        press("Resolve 3 conflicts");
        return made;
    }
    const question = () => document.activeElement.textContent;

    it("come one at a time, read out with their number, with nothing chosen", async () => {
        const { onImport } = await openConflicts();
        expect(question()).toBe(
            "Scores · Conflict 1 of 3 · 2 left after thisAna SantosQuiz 1 (Prelim), out of 10",
        );
        expect(screen.getAllByRole("radio").some(isChosen)).toBe(false);
        expect(screen.getByRole("button", { name: "Next" }).disabled).toBe(true);
        pick(/^Use 9/);
        press("Next");
        expect(question()).toContain("Conflict 2 of 3 · 1 left after thisBen Cruz");
        pick(/^Keep 6/);
        press("Next");
        expect(question()).toContain("Conflict 3 of 3 · 0 left after thisBen CruzExam");

        // A typed score is checked when Next is pressed.
        pick(/^Type the right score/);
        fireEvent.change(screen.getByRole("textbox", { name: "Type the right score" }), {
            target: { value: "55" },
        });
        press("Next");
        expect(screen.getByRole("alert").textContent).toBe("Type a whole number from 0 to 50.");
        fireEvent.change(screen.getByRole("textbox", { name: "Type the right score" }), {
            target: { value: "42" },
        });
        press("Next");

        expect(title()).toContain("Check what you chose");
        expect(document.activeElement.textContent).toBe(
            "All 3 resolved. Kept 1 saved score, used 1 score from your file, and corrected 1 score.",
        );
        press(PUT_IN);
        expect(onImport.mock.calls[0][0].edits.scores).toEqual({
            "901:1": "9",
            "901:2": "18",
            "901:3": "45",
            "902:2": "15",
            "902:3": "42",
        });
    });

    it("can wait, and can be gone back to", async () => {
        await openConflicts();
        press("Decide later");
        expect(question()).toContain("Ben CruzQuiz 1");
        press("Decide later");
        expect(question()).toContain("Ben CruzExam");
        pick(/^Leave it out/);
        press("Next");
        // The ones left for later, in their order.
        expect(question()).toContain("Conflict 2 of 3 · 1 left after thisAna SantosQuiz 1");
        press("Back");
        expect(question()).toContain("Ben CruzExam");
        expect(isChosen(screen.getByRole("radio", { name: /^Leave it out/ }))).toBe(true);
        press("Back");
        expect(title()).toContain("Check what was found");
    });

    it("are treated the same only after they are listed", async () => {
        const { onImport } = await openConflicts();
        expect(screen.queryByRole("button", { name: /^Do the same/ })).toBeNull();
        pick(/^Keep 7/);
        press("Do the same for the other one…");
        expect(question()).toBe("Keep the saved score for this one?");
        expect(screen.getByText("Ben Cruz, Quiz 1")).toBeTruthy();
        expect(screen.getByText("Keep 6, not 8")).toBeTruthy();
        press("Not now");
        expect(isChosen(screen.getByRole("radio", { name: /^Keep 7/ }))).toBe(true);
        press("Do the same for the other one…");
        press("Yes, do the same");
        // The score that is too high isn't one of them.
        expect(question()).toContain("Conflict 3 of 3 · 0 left after thisBen CruzExam");
        pick(/^Leave it out/);
        press("Next");
        press(PUT_IN);
        expect(onImport.mock.calls[0][0].edits.scores).toEqual({
            "901:2": "18",
            "901:3": "45",
            "902:2": "15",
        });
    });

    it("can be changed again at the end", async () => {
        const { onImport } = await openConflicts();
        pick(/^Keep 7/);
        press("Do the same for the other one…");
        press("Yes, do the same");
        pick(/^Leave it out/);
        press("Next");
        press("Change: Ana Santos, Quiz 1");
        expect(isChosen(screen.getByRole("radio", { name: /^Keep 7/ }))).toBe(true);
        pick(/^Use 9/);
        press("Next");
        expect(title()).toContain("Check what you chose");
        press(PUT_IN);
        expect(onImport.mock.calls[0][0].edits.scores["901:1"]).toBe("9");
    });

    it("say why they are asked again when they are changed", async () => {
        // Two with one name: matched by its place, which has another number of items.
        const groups = [
            [
                "Quizzes",
                [
                    ["Quiz", 10],
                    ["Quiz", 20],
                ],
            ],
            GROUPS[1],
        ];
        renderDialog({ tasks: [{ ...TASKS[0], title: "Quiz 1", maxScore: 15 }, TASKS[2]] });
        await choose(makeFile(sheet("Prelim", ROWS, groups)));
        press("Resolve 1 conflict");
        const why = /It has 10 items in your file and 15 in your class\./;
        expect(screen.getByText(why)).toBeTruthy();
        pick(/^Add it as a new task/);
        press("Next");
        // Then the second one's place is the same task.
        expect(screen.getByText(/It has 20 items in your file and 15/)).toBeTruthy();
        pick(/^Add it as a new task/);
        press("Next");
        fireEvent.click(screen.getAllByRole("button", { name: /^Change: Quiz/ })[0]);
        expect(screen.getByText(why)).toBeTruthy();
    });

    it("say when and why the saved score last changed", async () => {
        await openConflicts({
            changes: [
                {
                    id: 1,
                    taskId: 1,
                    enrolmentId: 901,
                    oldScore: 5,
                    newScore: 7,
                    reason: "Rechecked",
                    changedAt: "2026-11-02T03:00:00Z",
                },
            ],
        });
        const keep = screen.getByRole("radio", { name: /^Keep 7/ }).closest("label");
        expect(keep.textContent).toContain("Nov 2, 2026");
        expect(keep.textContent).toContain("Rechecked");
    });

    it("lets a student be chosen from the whole class", async () => {
        const { onImport } = renderDialog();
        await choose(makeFile(sheet("Prelim", [["Santos, Anna", [9, 18, 45]], ROWS[1]])));
        press("Resolve 1 conflict");
        expect(question()).toContain("Students · Conflict 1 of 1 · 0 left after thisSantos, Anna");
        // Nothing can wait when it is the last one.
        expect(screen.queryByRole("button", { name: "Decide later" })).toBeNull();
        pick("Ana Santos");
        press("Next");
        press(PUT_IN);
        expect(onImport.mock.calls[0][0].counts.scores).toBe(6);
    });
});

// Attendance (T-JM-228).
describe("the attendance", () => {
    const SETTINGS = { absentWeight: 1, lateWeight: 0.5, consultAfter: 3, dropAfter: 6 };
    const SESSIONS = [{ id: 7, term: "prelim", heldOn: "2026-08-17", marks: { 901: "absent" } }];
    const withDates = (headings, ...marks) => makeFile(addAttendance(sheet(), headings, marks));
    const question = () => document.activeElement.textContent;
    const SAVED = {
        tasks: TASKS,
        scores: { "901:1": 9, "901:2": 18, "901:3": 45, "902:1": 8, "902:2": 15, "902:3": 40 },
    };

    it("is counted by dates and by marks, and goes in", async () => {
        const { onImport } = renderDialog({ ...SAVED, attendance: SETTINGS });
        await choose(withDates(["2026-08-17", "2026-08-19"], [1, null], [null, 0.5]));
        expect(within(section("Attendance")).getByText("Dates: 2 new")).toBeTruthy();
        expect(within(section("Attendance")).getByText("Marks: 4 new")).toBeTruthy();
        expect(screen.getByText("This adds 2 dates and 4 attendance marks.")).toBeTruthy();
        press("See all attendance");
        expect(screen.getByText("Aug 17: 1 present, 1 absent")).toBeTruthy();
        expect(screen.getByText("Ben Cruz. Aug 19: Late")).toBeTruthy();
        press(PUT_IN);
        const [{ edits, terms }] = onImport.mock.calls[0];
        expect(terms).toEqual(["prelim"]);
        expect(edits.newSessions.map(({ heldOn }) => heldOn)).toEqual(["2026-08-17", "2026-08-19"]);
        expect(Object.values(edits.marks)).toEqual(["A", "P", "P", "L"]);
    });

    it("isn't mentioned in a file that has none, or only empty columns", async () => {
        renderDialog({ attendance: SETTINGS });
        await choose(makeFile(sheet()));
        expect(screen.queryByRole("heading", { level: 3, name: "Attendance" })).toBeNull();
        await choose(withDates(["Date"], [], []));
        expect(screen.queryByRole("heading", { level: 3, name: "Attendance" })).toBeNull();
    });

    it("says when the class doesn't take it, and that nothing else is new", async () => {
        renderDialog(SAVED);
        await choose(withDates(["2026-08-17"], [1], [0]));
        expect(
            within(section("Attendance")).getByText(
                "This file has attendance, but this class doesn't take it. Turn it on in Class settings to import it.",
            ),
        ).toBeTruthy();
        expect(screen.getByText("There is nothing new to import from this file.")).toBeTruthy();
    });

    it("says which dates are used already, and shows nothing to import when all is there", async () => {
        renderDialog({
            ...SAVED,
            attendance: SETTINGS,
            sessions: [
                {
                    id: 7,
                    term: "prelim",
                    heldOn: "2026-08-17",
                    marks: { 901: "absent", 902: "late" },
                },
                { id: 8, term: "midterm", heldOn: "2026-08-19", marks: {} },
            ],
        });
        await choose(withDates(["2026-08-17"], [1], [0.5]));
        expect(screen.getByText("Nothing to import: this file matches your class.")).toBeTruthy();
        await choose(withDates(["2026-08-17", "2026-08-19"], [1, 1], [0.5, 0]));
        expect(screen.getByText("Aug 19 is already in Midterm.")).toBeTruthy();
        expect(screen.getByText("Dates: 1 already in your class, 1 left out")).toBeTruthy();
        expect(screen.getByText("There is nothing new to import from this file.")).toBeTruthy();
    });

    it("asks for the day, then what a mark means, then about the marks that differ", async () => {
        const { onImport } = renderDialog({
            ...SAVED,
            attendance: SETTINGS,
            sessions: [...SESSIONS, { id: 8, term: "midterm", heldOn: "2026-12-04", marks: {} }],
        });
        await choose(withDates(["2026-08-17", "12/2"], [null, 1], [2, 2]));
        press("Resolve 3 conflicts");

        expect(question()).toBe(
            "Attendance dates · Conflict 1 of 1 · 0 left after this12/2Attendance in Prelim, 2 marks",
        );
        expect(screen.getByText(/This heading is text in your file, not a date\./)).toBeTruthy();
        pick(/^Choose the date/);
        press("Next");
        expect(screen.getByRole("alert").textContent).toBe("Choose the date of the session.");
        const typeDate = (value) =>
            fireEvent.change(document.querySelector('input[type="date"]'), { target: { value } });
        typeDate("2026-12-04");
        press("Next");
        expect(screen.getByRole("alert").textContent).toBe("Dec 4 is already in Midterm.");
        typeDate("2026-12-02");
        press("Next");

        expect(question()).toContain("Attendance values · Conflict 1 of 1");
        expect(question()).toContain("What does 2 mean in this file?");
        expect(question()).toContain("2 cells have it, the first for Ben Cruz on Aug 17.");
        expect(screen.getAllByRole("radio")).toHaveLength(4);
        pick("Late");
        press("Next");

        expect(question()).toContain("Ana SantosAug 17 (Prelim)");
        expect(
            screen.getByText("Your file has a different mark from the one already saved."),
        ).toBeTruthy();
        expect(screen.getByText(/The cell in your file is empty/)).toBeTruthy();
        pick(/^Keep Absent/);
        press("Next");

        expect(title()).toContain("Check what you chose");
        expect(screen.getByText("12/2 (Prelim)")).toBeTruthy();
        expect(screen.getByText("Keep Absent, not Present")).toBeTruthy();
        press(PUT_IN);
        const [{ edits }] = onImport.mock.calls[0];
        expect(edits.newSessions).toEqual([
            { key: "session-1", term: "prelim", heldOn: "2026-12-02" },
        ]);
        expect(edits.marks).toEqual({
            "902:7": "L",
            "901:session-1": "A",
            "902:session-1": "L",
        });
    });

    it("says why it asks about a mark the class counts in another way", async () => {
        renderDialog({
            ...SAVED,
            attendance: { ...SETTINGS, lateWeight: 1, absentWeight: 2 },
        });
        await choose(withDates(["2026-08-17"], [1], [0]));
        press("Resolve 1 conflict");
        expect(
            screen.getByText(
                "Class records often use 1 for Absent, but this class counts 1 as Late.",
            ),
        ).toBeTruthy();
    });

    it("asks about a mark in one cell, and says when a date is outside the school year", async () => {
        renderDialog({ ...SAVED, attendance: SETTINGS });
        await choose(withDates(["2026-08-17", "2024-08-19"], [2, 1], []));
        expect(
            screen.getByText(
                "Aug 19, 2024 isn't in this class's school year, 2026–2027. Check the year in your file.",
            ),
        ).toBeTruthy();
        press("Resolve 1 conflict");
        expect(question()).toContain("1 cell has it, for Ana Santos on Aug 17.");
    });

    it("stops at more than 100 new dates", async () => {
        const days = Array.from({ length: 101 }, (_, at) =>
            new Date(Date.UTC(2026, 7, 1 + at)).toISOString().slice(0, 10),
        );
        renderDialog({ ...SAVED, attendance: SETTINGS });
        await choose(
            withDates(
                days,
                days.map(() => 0),
                [],
            ),
        );
        expect(
            screen.getByText("One import can add up to 100 dates. Import one term at a time."),
        ).toBeTruthy();
        expect(screen.getByRole("button", { name: PUT_IN }).disabled).toBe(true);
    });
});

describe("leaving", () => {
    it("asks once a file is read, and nothing is added", async () => {
        const { onImport, onClose } = renderDialog();
        await choose(makeFile(sheet()));
        press("Cancel");
        const dialog = screen.getByRole("alertdialog", { name: "Leave the import?" });
        expect(within(dialog).getByText("Nothing from the file has been added.")).toBeTruthy();
        fireEvent.click(within(dialog).getByRole("button", { name: "Stay" }));
        expect(onClose).not.toHaveBeenCalled();
        press("Close");
        fireEvent.click(
            within(screen.getByRole("alertdialog")).getByRole("button", { name: "Leave" }),
        );
        expect(onClose).toHaveBeenCalledOnce();
        expect(onImport).not.toHaveBeenCalled();
    });

    it("asks before the browser's tab is closed too", async () => {
        renderDialog();
        const close = () => {
            const event = new Event("beforeunload", { cancelable: true });
            window.dispatchEvent(event);
            return event.defaultPrevented;
        };
        expect(close()).toBe(false);
        await choose(makeFile(sheet()));
        await waitFor(() => expect(close()).toBe(true));
    });
});
