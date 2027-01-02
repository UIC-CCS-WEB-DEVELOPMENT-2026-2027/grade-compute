// The professor's workspace against the real API (T-JM-79, T-JM-86, T-JM-95, T-JM-96;
// spec/roles/professor.md): a class and its code, a rule made from a file, the roster, the class record
// with a task typed in and a pasted block, its unsaved changes kept and asked
// about before leaving, the demo roster's 40 students, and the class's settings
// with attendance. Each test makes its own professor (and
// students) with testData.js, so none of them goes past the API's limits or
// changes the seed data; the demo roster's test makes the demo class again first.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { cellIn, gridOf, paste, signIn, signInTo, typeInto } from "./helpers.js";
import {
    createAccount,
    createProfessorRule,
    createStudent,
    createStudents,
    createTeachingClass,
    resetDemoRoster,
} from "./testData.js";

// Class record files with made-up students, which the unit tests read too.
const TEST_FILES = "src/test/files/";

// A professor of their own, signed in on their classes.
async function signInProfessor(page, name) {
    const email = createAccount("professor", name);
    createProfessorRule(email);
    await signInTo(page, email, "/professor/classes");
    return email;
}

test("a professor creates a class and manages its code", async ({ page }) => {
    await signInProfessor(page, "Prof. Code Keeper");
    await expect(page.getByText(/^No classes in /)).toBeVisible();

    await page.getByRole("button", { name: "New class" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Create class" }).click();
    await expect(dialog.getByText("Please enter the subject code.")).toBeVisible();
    await dialog.getByLabel("Subject code").fill("e2e301");
    await dialog.getByLabel("Subject name").fill("Classes Made Here");
    await dialog.getByLabel("Section").fill("BSIT-3C");
    await expect(dialog.getByLabel("Grading rule")).toHaveValue(/\d+/);
    await dialog.getByRole("button", { name: "Create class" }).click();

    await expect(page).toHaveURL(/\/professor\/classes\/\d+/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Classes Made Here");
    const code = page.getByLabel("Class code");
    const first = (await code.textContent()).trim();
    expect(first).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);

    await page.getByRole("button", { name: "New code" }).click();
    await expect(code).not.toHaveText(first);
    await page.getByRole("button", { name: "Turn off" }).click();
    await expect(
        page.getByText("Joining is off. Make a new code to let students join again."),
    ).toBeVisible();

    await expect(page.getByRole("link", { name: "E2E301 BSIT-3C" })).toBeVisible(); // the sidebar
    await page.getByRole("link", { name: "All classes" }).click();
    await expect(page.getByRole("main").getByRole("link", { name: /E2E301/ })).toContainText(
        "0 students",
    );
});

test("a rule is made from a class record file, checked and saved", async ({ page }) => {
    await signInProfessor(page, "Prof. File Reader");
    await page.getByRole("link", { name: "Grade Rules" }).click();
    await page.getByRole("button", { name: "Make a rule from a file" }).click();
    const dialog = page.getByRole("dialog");
    const choose = (name) => dialog.locator("input[type=file]").setInputFiles(TEST_FILES + name);

    await choose("locked.xlsx");
    await expect(dialog.getByRole("alert")).toHaveText(
        "This file is locked with a password. Remove the password, then try again.",
    );
    // The college layout, saved by Excel: three terms graded the same way.
    await choose("college.xlsx");
    await expect(dialog.getByText("Prelim: 15 tasks, 8 students")).toBeVisible();
    await expect(dialog.getByRole("alert")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("New rule");
    await expect(
        page.getByText("Made from college.xlsx. It gives the same grades as your file."),
    ).toBeVisible();
    await expect(page.getByLabel("Base")).toHaveValue("40");
    await expect(page.getByLabel("Empty tasks")).toHaveValue("zero");
    await page.getByLabel("Rule name").fill("From my own sheet");
    await page.getByRole("button", { name: "Create rule" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("From my own sheet");
    await expect(page.getByText("Linear base 40")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Linear base 40")).toBeVisible();
    await expect(page.getByText("Made from college.xlsx")).toHaveCount(0);
});

test("a file the app can't read by itself asks where things are, and a rule comes out of it", async ({
    page,
}) => {
    await signInProfessor(page, "Prof. Odd Layout");
    await page.getByRole("link", { name: "Grade Rules" }).click();
    await page.getByRole("button", { name: "Make a rule from a file" }).click();
    // Two sheets with codes for names, headings in Filipino and no formulas.
    await page.locator("input[type=file]").setInputFiles(`${TEST_FILES}codes.xlsx`);

    const map = page.getByRole("dialog", { name: /Show where things are/ });
    await expect(map.getByRole("heading")).toContainText("Which column has the students' names?");
    await expect(map.getByLabel("Sheet")).toHaveValue("Una");
    await map.getByRole("gridcell", { name: "M1", exact: true }).click();
    await expect(map.getByRole("status")).toHaveText("Column A");
    await map.getByRole("button", { name: "Next" }).click();
    await expect(map.getByRole("status")).toHaveText("Row 2: M1");
    await map.getByRole("button", { name: "Next" }).click();
    await expect(map.getByRole("status")).toHaveText("Row 13: M12");
    await map.getByRole("button", { name: "Next" }).click();
    await map.getByRole("button", { name: "There isn't one" }).click();
    await expect(map.getByRole("status")).toHaveText("Columns B to D");
    await map.getByRole("button", { name: "Next" }).click();
    await map.getByRole("button", { name: "Use 100 for every task" }).click();
    await map.getByLabel("Ikatlo").fill("50");
    await map.getByRole("button", { name: "Next" }).click();
    // By keyboard: the cell after the last score is the grade.
    await page.keyboard.press("Enter");
    await expect(map.getByRole("status")).toHaveText("Column E");
    await map.getByRole("button", { name: "Next" }).click();
    await expect(map.getByRole("heading")).toContainText("Use this for Ikalawa too?");
    await map.getByRole("button", { name: "Use it there too" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Una: 3 tasks, 12 students")).toBeVisible();
    await expect(dialog.getByText("Ikalawa: 3 tasks, 12 students")).toBeVisible();
    await dialog.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Rule name").fill("From an odd sheet");
    await page.getByRole("button", { name: "Create rule" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("From an odd sheet");
    for (const criterion of ["Una", "Ikalawa", "Ikatlo"]) {
        await expect(page.getByText(criterion).first()).toBeVisible();
    }
});

test("a student invited by email joins, shows missing tasks, and is removed until allowed back", async ({
    page,
    browser,
}) => {
    const professor = createAccount("professor", "Prof. Roster Keeper");
    const student = createStudent("Rhea Roster");
    const { classId } = createTeachingClass(professor, {
        code: "E2E302",
        name: "Roster Subject",
        tasks: [{ term: "prelim", criterionKey: "labs", title: "Lab 1", maxScore: 50 }],
    });
    await signInTo(page, professor, "/professor/classes");
    await page.goto(`/professor/classes/${classId}?tab=students`);
    await expect(page.getByText("No students yet")).toBeVisible();

    // An email no one has gets the same answer as the student's.
    const nobody = `nobody-${student}`;
    await page.getByLabel("Invite students by email").fill(`${student}\n${nobody}`);
    await page.getByRole("button", { name: "Send 2 invitations" }).click();
    await expect(page.getByText("2 invitations sent.")).toBeVisible();
    const waiting = page.getByRole("list", { name: "Invitations waiting" });
    await expect(waiting.getByRole("listitem")).toHaveCount(2);
    await waiting.getByRole("button", { name: `Cancel the invitation to ${nobody}` }).click();
    await expect(waiting.getByRole("listitem")).toHaveCount(1);

    const theirs = await browser.newPage();
    await signInTo(theirs, student, "/student/dashboard");
    const invitation = theirs.getByRole("list", { name: "Class invitations" });
    await expect(invitation).toContainText("Prof. Roster Keeper invited you to E2E302");
    await invitation.getByRole("button", { name: "Review" }).click();
    await invitation.getByRole("button", { name: "Join class" }).click();
    await expect(theirs.getByText("You joined Roster Subject.")).toBeVisible();

    // The tab reuses its last answers for 30 seconds, a reload included.
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();

    await page.getByRole("button", { name: "1 missing tasks for Rhea Roster" }).click();
    await expect(page.getByRole("dialog")).toContainText("Lab 1");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Remove Rhea Roster" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove student" }).click();
    await expect(page.getByText("No students yet")).toBeVisible();
    await page.getByRole("button", { name: "No longer in this class" }).click();
    await expect(page.getByText(/^Removed on /)).toBeVisible();
    await page.getByRole("button", { name: "Allow Rhea Roster to rejoin" }).click();
    await expect(page.getByText("Rhea Roster can use the class code again.")).toBeVisible();
    await theirs.close();
});

// What the students' cells show in a column, read from the page in one go: asking
// for each cell by itself is slow in a large class.
const shownInColumn = (grid, column, names) =>
    grid.evaluate(
        (table, { column, names }) => {
            const rowOf = new Map(
                [...table.querySelectorAll("tbody th[data-cell]")].map((name) => [
                    name.title,
                    name.dataset.cell.split("|")[0],
                ]),
            );
            return names.map((name) => {
                const cell = table.querySelector(`[data-cell="${rowOf.get(name)}|${column}"]`);
                if (!cell) return null;
                const copy = cell.cloneNode(true);
                copy.querySelectorAll(".sr-only").forEach((item) => item.remove());
                return copy.textContent;
            });
        },
        { column, names },
    );

// What a cell shows, without the words only screen readers hear.
const shown = (cell) =>
    cell.evaluate((element) => {
        const copy = element.cloneNode(true);
        copy.querySelectorAll(".sr-only").forEach((item) => item.remove());
        return copy.textContent;
    });

test("the class record takes a typed task and a pasted block, refuses a bad cell, saves once, and keeps each change", async ({
    page,
    browser,
}) => {
    const professor = createAccount("professor", "Prof. Grid Keeper");
    const ana = createStudent("Ana Grid");
    const ben = createStudent("Ben Grid");
    const { classId } = createTeachingClass(professor, {
        code: "E2E303",
        name: "Grid Subject",
        students: [ana, ben],
    });
    await signInTo(page, professor, "/professor/classes");
    await page.goto(`/professor/classes/${classId}?tab=scores`);
    const sheet = gridOf(page);

    // The + column adds the group's next task, its Number of items chosen.
    await sheet.getByRole("columnheader", { name: "Add Labs 1" }).click();
    await page.keyboard.type("50");
    await page.keyboard.press("Enter");
    await typeInto(page, await cellIn(sheet, "title", "Labs 1"), "Lab 1");
    const anaCell = await cellIn(sheet, "Ana Grid", "Lab 1");
    const benCell = await cellIn(sheet, "Ben Grid", "Lab 1");
    await anaCell.click();
    // The chosen cell has its thick border (T-JM-198): a style used to cancel it.
    await expect(anaCell).toHaveCSS("outline-style", "solid");
    await expect(anaCell).toHaveCSS("outline-width", "2px");
    await paste(anaCell, "42\n51\n");
    await expect.poll(() => shown(anaCell)).toBe("42");
    await expect.poll(() => shown(benCell)).toBe("51");
    await expect(benCell).toHaveAttribute("aria-invalid", "true");
    await benCell.click();
    await expect(page.getByRole("status", { name: "Sheet message" })).toHaveText(
        "Enter a score between 0 and 50.",
    );
    await page.getByRole("button", { name: "Save 3 changes" }).click();
    await expect(
        page.getByText("Fix the marked cells, then save again. Nothing was saved."),
    ).toBeVisible();

    await typeInto(page, benCell, "48");
    await page.getByRole("button", { name: "Save 3 changes" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await expect(sheet.locator("tfoot tr", { hasText: "Pass rate" })).toContainText("100%");

    // Saved, the task has its id: its cells are found again.
    const anaSaved = await cellIn(sheet, "Ana Grid", "Lab 1");
    await typeInto(page, anaSaved, "45");
    await page.getByLabel("Reason for changing saved scores (optional)").fill("Rechecked");
    await page.getByRole("button", { name: "Save 1 change" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await anaSaved.click();
    await page.getByRole("button", { name: "Changes (1)" }).click();
    await expect(page.getByRole("dialog")).toContainText("42 → 45, by Prof. Grid Keeper");
    await expect(page.getByRole("dialog")).toContainText(": Rechecked");

    // The student sees the score at once, locked.
    const context = await browser.newContext();
    const studentPage = await context.newPage();
    await signInTo(studentPage, ana, "/student/dashboard");
    await studentPage.getByRole("link", { name: "Open E2E303" }).click();
    await expect(studentPage.getByText("45 / 50").first()).toBeVisible();
    await expect(studentPage.getByText("Locked · Official").first()).toBeVisible();
    await context.close();
});

test("a task can't take a name its term already uses, whatever its group", async ({ page }) => {
    // T-JM-199: marked as it's typed, and nothing is saved until it's changed.
    const professor = createAccount("professor", "Prof. Name Keeper");
    const ana = createStudent("Ana Name");
    const { classId } = createTeachingClass(professor, {
        code: "E2E307",
        name: "Name Subject",
        students: [ana],
        tasks: [{ term: "prelim", criterionKey: "labs", title: "Lab 1", maxScore: 50 }],
    });
    await signInTo(page, professor, "/professor/classes");
    await page.goto(`/professor/classes/${classId}?tab=scores`);
    const sheet = gridOf(page);

    await sheet.getByRole("columnheader", { name: "Add Exam 1" }).click();
    await page.keyboard.type("100");
    await page.keyboard.press("Enter");
    await typeInto(page, await cellIn(sheet, "title", "Exam 1"), "lab.1");
    const heading = await cellIn(sheet, "title", "lab.1");
    await expect(heading).toHaveAttribute("aria-invalid", "true");
    const onItsName = { position: { x: 6, y: 6 } }; // not on its menu
    await heading.click(onItsName);
    await expect(page.getByRole("status", { name: "Sheet message" })).toHaveText(
        "Another task this term is already named Lab 1.",
    );
    await page.getByRole("button", { name: "Save 1 change" }).click();
    await expect(
        page.getByText("Fix the marked cells, then save again. Nothing was saved."),
    ).toBeVisible();

    await heading.click(onItsName);
    await page.keyboard.type("Prelim Exam");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Save 1 change" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await page.reload();
    await expect(
        gridOf(page).locator('[data-cell^="title|"]:has([title="Prelim Exam"])'),
    ).toHaveCount(1);
});

test("the class record keeps unsaved changes across the class's tabs and asks before leaving", async ({
    page,
}) => {
    // T-JM-95: the Students tab and back keeps them; Back and a link ask first.
    // The record opens in full screen (T-JM-96): its class menu opens Students.
    const professor = createAccount("professor", "Prof. Leave Keeper");
    const ana = createStudent("Ana Leave");
    createTeachingClass(professor, { code: "E2E304", name: "Leave Subject", students: [ana] });
    await signInTo(page, professor, "/professor/classes");
    await page.getByRole("link", { name: /Leave Subject/ }).click();
    await page.getByRole("tab", { name: "Class record" }).click();
    const sheet = gridOf(page);
    await sheet.getByRole("columnheader", { name: "Add Labs 1" }).click();
    await page.keyboard.type("50");
    await page.keyboard.press("Enter");
    const anaCell = await cellIn(sheet, "Ana Leave", "Labs 1");
    await typeInto(page, anaCell, "40");

    await page.getByRole("button", { name: /^E2E304 .*: the class's parts$/ }).click();
    await page.getByRole("menuitem", { name: "Students" }).click();
    await expect(page.getByRole("navigation", { name: "Sidebar navigation" })).toBeVisible();
    await page.getByRole("tab", { name: "Class record" }).click();
    await expect(page.getByRole("button", { name: "Full screen" })).toHaveAttribute(
        "aria-pressed",
        "true",
    );
    await expect.poll(() => shown(anaCell)).toBe("40");

    const dialog = page.getByRole("alertdialog");
    await page.goBack();
    await expect(dialog).toContainText("Leave without saving?");
    await expect(dialog).toContainText("Your 2 unsaved changes in this class record will be lost.");
    await dialog.getByRole("button", { name: "Stay" }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => shown(anaCell)).toBe("40");

    // Esc leaves full screen; the back link shows again.
    await anaCell.click();
    await page.keyboard.press("Escape");
    await page.getByRole("link", { name: "All classes", exact: true }).click();
    await dialog.getByRole("button", { name: "Leave" }).click();
    await expect(page).toHaveURL(/\/professor\/classes$/);
});

test("the demo roster's class takes 40 pasted scores in one save, and sums up its Prelim", async ({
    page,
}) => {
    const { classId, names } = resetDemoRoster();
    expect(names).toHaveLength(40);
    await page.goto("/");
    await signIn(page, { email: "maria@faculty.edu", password: "password123" });
    await page.waitForURL("**/professor/classes");

    // T-JM-89's made-up Prelim: 30 of the 40 pass.
    await page.goto(`/professor/classes/${classId}?tab=scores&term=prelim`);
    const prelim = gridOf(page);
    await expect(await cellIn(prelim, "rate", "Prelim grade")).toHaveText("75%");

    await page.getByRole("tab", { name: "Midterm" }).click();
    const midterm = gridOf(page, "Midterm");
    const scores = names.map((_, index) => String(index % 11));
    const first = await cellIn(midterm, names[0], "TLA.1");
    await first.click();
    await paste(first, `${scores.join("\n")}\n`);
    await expect
        .poll(async () => shown(await cellIn(midterm, names[39], "TLA.1")))
        .toBe(scores[39]);
    await page.getByRole("button", { name: "Save 40 changes" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    await page.reload();
    const again = gridOf(page, "Midterm");
    await expect.poll(async () => shown(await cellIn(again, names[39], "TLA.1"))).toBe(scores[39]);

    // Pasting by name (T-JM-88): rows in any order and name form, onto a name.
    const name = again.getByRole("rowheader", { name: names[5], exact: true });
    await cellIn(again, names[5], "TLA.1"); // scrolls to the row
    await name.click();
    await paste(name, "Dela Cruz, Juan\t9\nno one here\t5\n");
    await expect.poll(async () => shown(await cellIn(again, "Juan Dela Cruz", "TLA.1"))).toBe("9");
    await expect(
        page.getByText("Not pasted, no single student matches: no one here."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Save 1 change" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
});

// The college layout as Excel saves it, into a class of 40 with seven of its eight
// students, where one name is spelled another way and one score is different.
test("a class record file goes into the class once its conflicts are resolved, and students see their scores", async ({
    page,
    browser,
}) => {
    const professor = createAccount("professor", "Prof. File Importer");
    const others = Array.from({ length: 33 }, (_, index) => `Filler Student ${index + 1}`);
    const names = [
        ...["Andrea Abadd", "Ben Bautista", "Carlo Cruz", "Diana Dela Peña"],
        ...["Elias Enriquez", "Faye Flores", "Gino Garcia"],
        ...others,
    ];
    const students = createStudents(names);
    const { classId } = createTeachingClass(professor, {
        code: "E2E309",
        name: "Imported Subject",
        template: "College, outcomes-based (CO1–CO3)",
        students,
        tasks: [
            {
                term: "prelim",
                criterionKey: "co1-tla",
                title: "TLA.1",
                maxScore: 10,
                scores: { [students[1]]: 4 },
            },
        ],
    });
    await signInTo(page, professor, "/professor/classes");
    await page.goto(`/professor/classes/${classId}?tab=scores&term=prelim`);
    const prelim = gridOf(page);
    const ben = () => cellIn(prelim, "Ben Bautista", "TLA.1");
    await expect.poll(async () => shown(await ben())).toBe("4");

    const importFile = async () => {
        await page.getByRole("button", { name: "More" }).click();
        await page.getByRole("menuitem", { name: "Import from a file" }).click();
        const dialog = page.getByRole("dialog");
        await dialog.locator("input[type=file]").setInputFiles(`${TEST_FILES}college.xlsx`);
        return dialog;
    };
    const dialog = await importFile();
    await expect(dialog.getByText("6 matched, 1 hasn't joined, 1 needs your choice")).toBeVisible();
    await expect(dialog.getByText("6 of 6 Midterm grades match your file.")).toBeVisible();
    await expect(
        dialog.getByText(/This file has attendance, but this class doesn't take it\./),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Resolve 2 conflicts" }).click();

    await expect(dialog.getByText("Students · Conflict 1 of 1 · 0 left after this")).toBeVisible();
    await expect(dialog.getByRole("radio", { checked: true })).toHaveCount(0);
    await dialog.getByText("Andrea Abadd").click();
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(dialog.getByText("Scores · Conflict 1 of 1 · 0 left after this")).toBeVisible();
    await dialog.getByText("Use 9").click();
    await dialog.getByRole("button", { name: "Next" }).click();
    await expect(
        dialog.getByText("All 2 resolved. Used 1 score from your file and matched 1 student."),
    ).toBeVisible();
    for (const term of ["Prelim", "Midterm", "Finals"]) {
        await expect(dialog.getByText(`7 of 7 ${term} grades match your file.`)).toBeVisible();
    }
    await dialog.getByRole("button", { name: "Put in the class record" }).click();
    await expect(
        page.getByText("Imported 282 scores and 44 new tasks. Check them, then save."),
    ).toBeVisible();
    await expect.poll(async () => shown(await ben())).toBe("9");

    // One undo takes it all back, and redo puts it in again.
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("button", { name: "Save 0 changes" })).toBeVisible();
    await expect.poll(async () => shown(await ben())).toBe("4");
    await page.getByRole("button", { name: "Redo" }).click();
    await page.getByRole("button", { name: "Save 326 changes" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    const theirs = await (await browser.newContext({ timezoneId: "Asia/Manila" })).newPage();
    await signInTo(theirs, students[1], "/student/dashboard");
    await theirs.getByRole("link", { name: "Open E2E309" }).click();
    await expect(theirs.getByText("9 / 10").first()).toBeVisible();

    await page.reload();
    await expect.poll(async () => shown(await ben())).toBe("9");
    const again = await importFile();
    await again.getByRole("button", { name: "Resolve 1 conflict" }).click();
    await again.getByText("Andrea Abadd").click();
    await again.getByRole("button", { name: "Next" }).click();
    await expect(again.getByText("There is nothing new to import from this file.")).toBeVisible();
});

// The college file's dates and marks (T-JM-228). In each term Carlo is absent on the
// first date, and Elias is late on the second.
test("the attendance of a class record is imported, and the students see their absences", async ({
    page,
    browser,
}) => {
    const professor = createAccount("professor", "Prof. Mark Importer");
    const students = createStudents(["Carlo Cruz", "Elias Enriquez"]);
    const [carlo] = students;
    const { classId } = createTeachingClass(professor, {
        code: "E2E312",
        name: "Attended Subject",
        template: "College, outcomes-based (CO1–CO3)",
        students,
        sessions: [{ term: "prelim", heldOn: "2026-08-17", marks: { [carlo]: "late" } }],
    });
    await signInTo(page, professor, "/professor/classes");
    const record = `/professor/classes/${classId}?tab=scores&term=prelim`;
    await page.goto(record);
    const markOf = (on, student, day) =>
        cellIn(gridOf(on), student, day).then((cell) => shown(cell));
    await expect.poll(() => markOf(page, "Carlo Cruz", "Aug 17")).toBe("0.5");

    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("menuitem", { name: "Import from a file" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("input[type=file]").setInputFiles(`${TEST_FILES}college.xlsx`);
    await expect(dialog.getByText("Dates: 5 new, 1 already in your class")).toBeVisible();
    await expect(dialog.getByText("Marks: 11 new, 1 needs your choice")).toBeVisible();
    await dialog.getByRole("button", { name: "Resolve 1 conflict" }).click();
    await expect(dialog.getByText("Aug 17 (Prelim)")).toBeVisible();
    await dialog.getByText("Use Absent").click();
    await dialog.getByRole("button", { name: "Next" }).click();
    await dialog.getByRole("button", { name: "Put in the class record" }).click();
    await expect(page.getByText(/5 dates, and 12 attendance marks\. Check them/)).toBeVisible();
    await expect.poll(() => markOf(page, "Carlo Cruz", "Aug 17")).toBe("1");

    // In another tab, somebody marks Carlo present before this is saved.
    const other = await page.context().newPage();
    await other.goto(record);
    await typeInto(other, await cellIn(gridOf(other), "Carlo Cruz", "Aug 17"), "P");
    await other.getByRole("button", { name: "Save 1 change" }).click();
    await expect(other.getByText("Saved.")).toBeVisible();
    await other.close();

    await page.getByRole("button", { name: /^Save \d+ changes$/ }).click();
    await expect(
        page.getByText(/Some scores or attendance were changed elsewhere\. Nothing was saved/),
    ).toBeVisible();
    await expect.poll(() => markOf(page, "Carlo Cruz", "Aug 17")).toBe("0");
    await page.getByRole("button", { name: /^Save \d+ changes$/ }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await expect.poll(() => markOf(page, "Elias Enriquez", "Aug 19")).toBe("0.5");

    const theirs = await (await browser.newContext({ timezoneId: "Asia/Manila" })).newPage();
    await signInTo(theirs, carlo, "/student/dashboard");
    await theirs.getByRole("link", { name: "Open E2E312" }).click();
    await expect(theirs.getByText("2 absences")).toBeVisible();
});

// A class with the wrong rule and nothing in it, and the Master's layout: its rule is
// made from the file, used, and the same import goes on. The file is chosen once.
test("a class gets its rule from the file being imported, then its tasks and scores", async ({
    page,
}) => {
    const professor = createAccount("professor", "Prof. Right Rule");
    const students = createStudents([
        ...["Andrea Abad", "Ben Bautista", "Carlo Cruz", "Diana Dela Peña"],
        ...["Elias Enriquez", "Faye Flores", "Gino Garcia", "Hazel Hernandez"],
    ]);
    const { classId } = createTeachingClass(professor, {
        code: "E2E310",
        name: "Wrong Rule",
        students,
    });
    await signInTo(page, professor, "/professor/classes");
    await page.goto(`/professor/classes/${classId}?tab=scores&term=prelim`);
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("menuitem", { name: "Import from a file" }).click();
    const dialog = page.getByRole("dialog", { name: /Import from a file/ });
    await dialog.locator("input[type=file]").setInputFiles(`${TEST_FILES}masters.xlsx`);
    await dialog.getByRole("combobox").selectOption({ label: "Prelim" });
    await expect(dialog.getByText("0 of 7 Prelim grades match your file.")).toBeVisible();
    await dialog.getByRole("button", { name: "Make a rule from this file" }).click();

    // Going back without a rule changes nothing.
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("New rule");
    await page.getByRole("link", { name: "Back to the import" }).click();
    await expect(dialog.getByText("masters.xlsx")).toBeVisible();
    await expect(dialog.getByRole("combobox")).toHaveValue("prelim");
    await dialog.getByRole("button", { name: "Make a rule from this file" }).click();

    await expect(page.getByText(/go on with your import into E2E310 BSIT-3C/)).toBeVisible();
    await page.getByLabel("Rule name").fill("From my Master's sheet");
    await page.getByRole("button", { name: "Create rule" }).click();
    const question = page.getByRole("alertdialog");
    await expect(question).toContainText("Use From my Master's sheet for E2E310 BSIT-3C?");
    await question.getByRole("button", { name: "Use this rule" }).click();

    await expect(question).toHaveCount(0);
    await expect(dialog.getByText("masters.xlsx")).toBeVisible();
    await expect(dialog.getByRole("combobox")).toHaveValue("prelim");
    await expect(dialog.getByText("7 of 7 Prelim grades match your file.")).toBeVisible();
    await dialog.getByRole("button", { name: "Put in the class record" }).click();
    await expect(page.getByText(/^Imported \d+ scores and 11 new tasks\./)).toBeVisible();
    await page.getByRole("button", { name: /^Save \d+ changes$/ }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await page.reload();
    const score = async () => shown(await cellIn(gridOf(page), "Ben Bautista", "TLA 1"));
    await expect.poll(score).toMatch(/^\d+$/);
    await page.goto(`/professor/classes/${classId}?tab=settings`);
    await expect(page.getByText("From my Master's sheet").first()).toBeVisible();
});

// The file keeps what is saved, and the app reads it back as the class it came from.
test("a class record is downloaded as Excel, and importing it back changes nothing", async ({
    page,
}) => {
    const professor = createAccount("professor", "Prof. File Keeper");
    const students = createStudents(["Ana Ñuñez", "Ben Bautista"]);
    const [ana, ben] = students;
    const { classId } = createTeachingClass(professor, {
        code: "E2E311",
        name: "Downloaded Subject",
        template: "College, outcomes-based (CO1–CO3)",
        students,
        tasks: [
            ["prelim", "co1-tla", "TLA.1", 10, { [ana]: 9, [ben]: 7 }],
            ["prelim", "exam", "=Prelim Exam", 60, { [ana]: 51 }],
            ["midterm", "exam", "Midterm Exam", 50, { [ana]: 0, [ben]: 44 }],
        ].map(([term, criterionKey, title, maxScore, scores]) => ({
            term,
            criterionKey,
            title,
            maxScore,
            scores,
        })),
    });
    await signInTo(page, professor, "/professor/classes");
    await page.goto(`/professor/classes/${classId}?tab=scores&term=prelim`);
    const score = await cellIn(gridOf(page), "Ben Bautista", "TLA.1");
    const choose = async (item) => {
        await page.getByRole("button", { name: "More" }).click();
        await page.getByRole("menuitem", { name: item }).click();
        return page.getByRole("dialog");
    };

    // What isn't saved yet is asked about, and goes along once it is saved.
    await typeInto(page, score, "8");
    const dialog = await choose("Download as Excel");
    await expect(dialog.getByText("You have 1 unsaved change.")).toBeVisible();
    await expect(dialog.locator(":focus")).toHaveCount(1); // not left on the menu
    const [download] = await Promise.all([
        page.waitForEvent("download"),
        dialog.getByRole("button", { name: "Save and download" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("E2E311 BSIT-3C Class Record.xlsx");
    await expect(page.getByText("Downloaded E2E311 BSIT-3C Class Record.xlsx.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save 0 changes" })).toBeVisible();

    const file = { name: "back.xlsx", mimeType: "", buffer: readFileSync(await download.path()) };
    const back = await choose("Import from a file");
    await back.locator("input[type=file]").setInputFiles(file);
    await expect(back.getByText("2 matched")).toBeVisible();
    await expect(back.getByText("Nothing to import: this file matches your class.")).toBeVisible();
    await back.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Leave" }).click();

    // A score given since is different from the file's.
    await typeInto(page, score, "5");
    await page.getByRole("button", { name: "Save 1 change" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    const changed = await choose("Import from a file");
    await changed.locator("input[type=file]").setInputFiles(file);
    await changed.getByRole("button", { name: "Resolve 1 conflict" }).click();
    await expect(changed.getByText("Use 8")).toBeVisible();
});

test.describe("in a class of 60 (T-JM-200)", () => {
    const NAMES = Array.from(
        { length: 60 },
        (_, index) => `Student ${String(index + 1).padStart(2, "0")}`,
    );
    const TITLES = Array.from({ length: 24 }, (_, index) => `Lab ${index + 1}`);

    // Opens a new class of 60 with 24 tasks, on the first student's first score.
    async function openLargeClass(page, code) {
        const professor = createAccount("professor", "Prof. Large Class");
        const { classId } = createTeachingClass(professor, {
            code,
            name: "Large Subject",
            students: createStudents(NAMES),
            tasks: TITLES.map((title) => ({
                term: "prelim",
                criterionKey: "labs",
                title,
                maxScore: 100,
            })),
        });
        await signInTo(page, professor, "/professor/classes");
        await page.goto(`/professor/classes/${classId}?tab=scores`);
        const sheet = gridOf(page);
        const first = await cellIn(sheet, NAMES[0], TITLES[0]);
        await first.click();
        return { sheet, first };
    }

    test("scores typed fast down a column land in the right cells", async ({ page }) => {
        // About 20 seconds on a quiet computer, 13 of them the 300 keys.
        test.setTimeout(60_000);
        const problems = [];
        page.on("pageerror", (error) => problems.push(error.message));
        const { sheet } = await openLargeClass(page, "E2E308");

        // Five two-digit scores and Enter, 20 ms between keys, 20 times over:
        // down four columns, 25 students each.
        for (let run = 0; run < 20; run += 1) {
            const title = TITLES[run % 4];
            const top = Math.floor(run / 4) * 5;
            const scores = [0, 1, 2, 3, 4].map((index) => String(10 + ((run * 7 + index) % 90)));
            const cell = await cellIn(sheet, NAMES[top], title);
            const column = (await cell.getAttribute("data-cell")).split("|")[1];
            await cell.click();
            for (const key of scores.flatMap((score) => [...score, "Enter"])) {
                await page.keyboard.press(key);
                await page.waitForTimeout(20);
            }
            await expect
                .poll(() => shownInColumn(sheet, column, NAMES.slice(top, top + 5)))
                .toEqual(scores);
        }
        await page.getByRole("button", { name: "Save 100 changes" }).click();
        await expect(page.getByText("Saved.")).toBeVisible();
        expect(problems).toEqual([]);
    });

    test("a score typed and scrolled out of view is still undone, redone and saved", async ({
        page,
    }) => {
        const { sheet, first } = await openLargeClass(page, "E2E309");
        const bottom = () => sheet.evaluate((table) => table.parentElement.scrollTo(0, 1e6));
        const save = (n) =>
            page.getByRole("button", { name: `Save ${n} change${n === 1 ? "" : "s"}` });
        // Screen readers hear the whole sheet: 3 heading rows, 60 students and 5
        // rows under them, though only those in view are drawn.
        await expect(sheet).toHaveAttribute("aria-rowcount", "68");
        expect(await sheet.locator("tbody tr").count()).toBeLessThan(40);

        await page.keyboard.type("37");
        await page.keyboard.press("Enter");
        await bottom();
        await expect(sheet.getByRole("rowheader", { name: NAMES[59], exact: true })).toBeVisible();
        await expect(first).toHaveCount(0); // not drawn any more
        await page.keyboard.press("Control+Z");
        await expect(save(0)).toBeDisabled();
        await page.keyboard.press("Control+Y");
        await expect(save(1)).toBeEnabled();

        // Still being typed when it's scrolled away: Ctrl+S keeps and saves it too.
        await page.keyboard.type("38");
        await bottom();
        await page.keyboard.press("Control+S");
        await expect(page.getByText("Saved.")).toBeVisible();
        await page.reload();
        for (const [index, score] of ["37", "38"].entries()) {
            await expect
                .poll(async () => shown(await cellIn(sheet, NAMES[index], TITLES[0])))
                .toBe(score);
        }
    });

    test("End, then Ctrl+Home, then typing goes to the first score", async ({ page }) => {
        const { sheet, first } = await openLargeClass(page, "E2E310");
        await page.keyboard.press("End");
        await expect(
            sheet.locator('[data-cell^="title|"]:has([title="Prelim grade"])'),
        ).toBeVisible();
        await page.keyboard.press("Control+End");
        await page.keyboard.press("Control+Home");
        await expect(first).toBeFocused();
        await page.keyboard.type("55");
        await page.keyboard.press("Enter");
        await expect.poll(() => shown(first)).toBe("55");
        await expect(await cellIn(sheet, NAMES[1], TITLES[0])).toBeFocused();
    });

    // The middle of the selection's square, and of a cell (T-JM-202).
    const middle = async (locator) => {
        const box = await locator.boundingBox();
        return [box.x + box.width / 2, box.y + box.height / 2];
    };

    test("the selection's square fills the scores it's dragged over", async ({ page }) => {
        const { sheet, first } = await openLargeClass(page, "E2E313");
        const square = sheet.locator("[data-fill-corner]");
        const score = async (row, column) => shown(await cellIn(sheet, NAMES[row], TITLES[column]));
        await page.keyboard.type("17");
        await page.keyboard.press("Enter");
        await page.keyboard.type("18");
        await page.keyboard.press("Enter");

        // The two scores, down four more rows: 17, 18, 17, 18.
        await first.click();
        await page.keyboard.press("Shift+ArrowDown");
        await page.mouse.move(...(await middle(square)));
        await page.mouse.down();
        await page.mouse.move(...(await middle(await cellIn(sheet, NAMES[5], TITLES[0]))), {
            steps: 5,
        });
        await page.mouse.up();
        for (const [index, expected] of ["17", "18", "17", "18", "17", "18", ""].entries()) {
            await expect.poll(() => score(index, 0)).toBe(expected);
        }

        // One score, right over two tasks.
        await first.click();
        await page.mouse.move(...(await middle(square)));
        await page.mouse.down();
        await page.mouse.move(...(await middle(await cellIn(sheet, NAMES[0], TITLES[2]))), {
            steps: 5,
        });
        await page.mouse.up();
        await expect.poll(() => score(0, 2)).toBe("17");
        await expect.poll(() => score(1, 2)).toBe("");
        await page.getByRole("button", { name: "Save 8 changes" }).click();
        await expect(page.getByText("Saved.")).toBeVisible();
    });

    test("dragging past the sheet's bottom edge scrolls it, to select and to fill", async ({
        page,
    }) => {
        const { sheet, first } = await openLargeClass(page, "E2E314");
        const area = sheet.locator("xpath=..");
        const box = await area.boundingBox();
        const last = sheet.getByRole("rowheader", { name: NAMES[59], exact: true });
        const [x, y] = await middle(first);
        const scrolled = () => area.evaluate((element) => element.scrollTop);
        // Drags to a little past the bottom edge and holds the mouse still there.
        const dragPastBottom = async (from) => {
            await page.mouse.move(...from);
            await page.mouse.down();
            await page.mouse.move(x, y + 60, { steps: 3 });
            await page.mouse.move(x, box.y + box.height + 20, { steps: 3 });
            await expect(last).toBeInViewport();
        };

        await dragPastBottom([x, y]);
        await expect(sheet.locator('[aria-selected="true"]').last()).toBeInViewport();
        await page.mouse.up();
        await expect(page.getByLabel(/^(Student 60|Passed).* 6\d cells selected$/)).toBeVisible();
        // Let go, it stays where it is.
        const stopped = await scrolled();
        await page.waitForTimeout(200);
        expect(await scrolled()).toBe(stopped);

        await page.keyboard.press("Control+Home");
        await page.keyboard.type("25");
        await page.keyboard.press("Enter");
        await first.click();
        await dragPastBottom(await middle(sheet.locator("[data-fill-corner]")));
        await page.mouse.up();
        for (const row of [59, 30, 1]) {
            await expect
                .poll(async () => shown(await cellIn(sheet, NAMES[row], TITLES[0])))
                .toBe("25");
        }
        await page.getByRole("button", { name: "Save 60 changes" }).click();
        await expect(page.getByText("Saved.")).toBeVisible();
    });

    test("Find a student goes to one whose row wasn't drawn, and typing goes on there", async ({
        page,
    }) => {
        const { sheet } = await openLargeClass(page, "E2E315");
        const row = sheet.getByRole("rowheader", { name: NAMES[56], exact: true });
        await expect(row).toHaveCount(0);
        await page.keyboard.press("Control+F");
        const field = page.getByRole("textbox", { name: "Find a student" });
        await expect(field).toBeFocused();
        await field.pressSequentially("student 5");
        await expect(page.getByText("1 of 10")).toBeVisible();
        await field.pressSequentially("7");
        await expect(page.getByText("1 of 1")).toBeVisible();
        await expect(row).toBeInViewport({ ratio: 0.95 });
        await page.keyboard.press("Escape");
        await expect(field).toHaveCount(0);
        await page.keyboard.type("64");
        await page.keyboard.press("Enter");
        await expect.poll(async () => shown(await cellIn(sheet, NAMES[56], TITLES[0]))).toBe("64");

        // Cut and paste, with the browser's own clipboard keys.
        const cell = await cellIn(sheet, NAMES[56], TITLES[0]);
        await cell.click();
        await page.keyboard.press("Control+X");
        await expect.poll(() => shown(cell)).toBe("");
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Control+V");
        await expect.poll(async () => shown(await cellIn(sheet, NAMES[57], TITLES[0]))).toBe("64");
    });
});

test.describe("hiding the class record's bar (T-JM-201)", () => {
    // A class with one saved score, open on it.
    async function openScoredClass(page, code) {
        const professor = createAccount("professor", "Prof. Bar Keeper");
        const ana = createStudent("Ana Bar");
        const { classId } = createTeachingClass(professor, {
            code,
            name: "Bar Subject",
            students: [ana],
            tasks: [
                {
                    term: "prelim",
                    criterionKey: "labs",
                    title: "Lab 1",
                    maxScore: 50,
                    scores: { [ana]: 40 },
                },
            ],
        });
        await signInTo(page, professor, "/professor/classes");
        await page.goto(`/professor/classes/${classId}?tab=scores`);
        const cell = await cellIn(gridOf(page), "Ana Bar", "Lab 1");
        await cell.click();
        return {
            cell,
            hide: page.getByRole("button", { name: "Hide the toolbar" }),
            show: page.getByRole("button", { name: "Show the toolbar" }),
            save: page.getByRole("button", { name: "Save 1 change" }),
            // The chosen cell's field in the bar.
            field: page.getByLabel(/^Ana Bar · Lab 1/),
        };
    }
    const scrollsSideways = (page) =>
        page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth);

    test("on a computer, one spot hides and shows it, and the sheet goes on without it", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        const { cell, hide, show, save, field } = await openScoredClass(page, "E2E311");

        // The mouse stays where it is, and each click does the other.
        const spot = await hide.boundingBox();
        const at = [spot.x + spot.width / 2, spot.y + spot.height / 2];
        await page.mouse.click(...at);
        await expect(show).toBeVisible();
        await expect(field).toBeHidden();
        await page.mouse.click(...at);
        await expect(hide).toBeVisible();
        await page.mouse.click(...at);
        await expect(show).toBeVisible();

        // Typing goes on in the chosen cell. What's wrong with it, the reason and
        // Save are all in view.
        await expect(cell).toBeFocused();
        await page.keyboard.type("51");
        await page.keyboard.press("Enter");
        await cell.click();
        await expect(page.getByRole("status", { name: "Sheet message" })).toHaveText(
            "Enter a score between 0 and 50.",
        );
        await expect(page.getByLabel("Reason for changing saved scores (optional)")).toBeVisible();
        await expect(save).toBeInViewport({ ratio: 1 });

        // F6 passes the hidden field: the status bar, the corner, the sheet.
        await page.keyboard.press("F6");
        await expect(page.getByRole("tab", { name: "Prelim" })).toBeFocused();
        await page.keyboard.press("F6");
        await expect(show).toBeFocused();
        await page.keyboard.press("F6");
        await expect(cell).toBeFocused();

        // On the Summary sheet, Save leaves the names' sorting menu alone.
        await page.getByRole("tab", { name: "Summary" }).click();
        await expect(save).toBeInViewport({ ratio: 1 });
        await page.getByRole("button", { name: "Menu for Student" }).click();
        await page.getByRole("menuitem", { name: "Sort Z to A" }).click();
        await expect(page.getByRole("columnheader", { name: /^Student/ })).toHaveAttribute(
            "aria-sort",
            "descending",
        );

        await page.getByRole("tab", { name: "Prelim" }).click();
        await typeInto(page, cell, "45");
        await save.click();
        await expect(page.getByText("Saved.")).toBeVisible();
        await expect(page.getByRole("button", { name: /^Save/ })).toHaveCount(0);
        await page.reload();
        await expect(show).toBeVisible();
        await cell.click();
        await page.keyboard.press("Control+Shift+F");
        await expect(hide).toBeVisible();
        await expect(cell).toBeFocused();
    });

    test("on a tablet it stays, and on a phone only its buttons hide", async ({ page }) => {
        await page.setViewportSize({ width: 768, height: 900 });
        const { cell, hide, show, save, field } = await openScoredClass(page, "E2E312");
        await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
        await expect(hide).toBeHidden();
        await expect(field).toBeVisible();
        expect(await scrollsSideways(page)).toBe(false);

        await page.setViewportSize({ width: 375, height: 667 });
        expect(await scrollsSideways(page)).toBe(false);
        await hide.click();
        await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
        await field.fill("44");
        await page.getByRole("button", { name: "Done" }).click();
        await expect.poll(() => shown(cell)).toBe("44");
        await expect(save).toBeInViewport({ ratio: 1 });
        expect(await scrollsSideways(page)).toBe(false);

        // Back on a tablet, the button that shows it is still there.
        await page.setViewportSize({ width: 768, height: 900 });
        await expect(field).toBeVisible();
        await show.click();
        await page.setViewportSize({ width: 375, height: 667 });

        // What a phone's row has no room for is in ⋯.
        await page.getByRole("button", { name: "Undo" }).click();
        await expect.poll(() => shown(cell)).toBe("40");
        await page.getByRole("button", { name: "More" }).click();
        await page.getByRole("menuitem", { name: "Redo" }).click();
        await expect.poll(() => shown(cell)).toBe("44");
        await save.click();
        await expect(page.getByText("Saved.")).toBeVisible();
    });
});

test("a heading's edge and its menu change a column's width, which stays after a reload", async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const TITLE = "Laboratory exercise 1: linked lists";
    const LONG_NAME = "Maria Cristina Dela Cruz-Villanueva";
    const professor = createAccount("professor", "Prof. Wide Column");
    const [ana, maria] = [createStudent("Ana Edge"), createStudent(LONG_NAME)];
    const { classId } = createTeachingClass(professor, {
        code: "E2E316",
        name: "Width Subject",
        students: [ana, maria],
        tasks: [
            {
                term: "prelim",
                criterionKey: "labs",
                title: TITLE,
                maxScore: 50,
                scores: { [ana]: 40 },
            },
        ],
    });
    await signInTo(page, professor, "/professor/classes");
    await page.goto(`/professor/classes/${classId}?tab=scores`);
    const sheet = gridOf(page);
    const score = await cellIn(sheet, "Ana Edge", TITLE);
    const heading = await cellIn(sheet, "title", TITLE);
    const student = sheet.getByRole("columnheader", { name: "Student" });
    const name = sheet.getByRole("rowheader", { name: LONG_NAME });
    const edgeOf = (cell) => cell.locator("[data-column-edge]");
    const widthOf = (cell) => cell.evaluate((element) => element.offsetWidth);
    const isCut = (cell) =>
        cell.evaluate((element) => {
            const text = element.querySelector(".truncate") ?? element;
            return text.scrollWidth > text.clientWidth;
        });
    const drag = async (cell, by) => {
        const box = await edgeOf(cell).boundingBox();
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + by, y + 40, { steps: 5 });
        await page.mouse.up();
    };
    const openMenu = async (cell, label) => {
        await cell.hover();
        await cell.getByRole("button", { name: label }).click();
    };

    // Dragged wider, with the chosen score still chosen.
    await score.click();
    expect(await isCut(heading)).toBe(true);
    const before = await widthOf(heading);
    await drag(heading, 60);
    await expect.poll(() => widthOf(heading)).toBe(before + 60);
    expect(await widthOf(score)).toBe(before + 60);
    await expect(score).toBeFocused();

    // Fitted to its name, by the edge and from the menu, and back.
    await edgeOf(heading).dblclick();
    await expect.poll(() => isCut(heading)).toBe(false);
    const fitted = await widthOf(heading);
    await openMenu(heading, `Menu for ${TITLE}`);
    await page.getByRole("menuitem", { name: "Reset width" }).click();
    await expect.poll(() => widthOf(heading)).toBe(before);
    await openMenu(heading, `Menu for ${TITLE}`);
    await page.getByRole("menuitem", { name: "Fit to name" }).click();
    await expect.poll(() => widthOf(heading)).toBe(fitted);

    // The names, and the group's name still starts past them.
    const names = await widthOf(name);
    await drag(student, -40);
    await expect.poll(() => widthOf(name)).toBe(names - 40);
    expect(await isCut(name)).toBe(true);
    await openMenu(sheet.getByRole("rowheader", { name: /^Task/ }), "Menu for the names");
    await page.getByRole("menuitem", { name: "Fit to name" }).click();
    await expect.poll(() => isCut(name)).toBe(false);
    const namesFitted = await widthOf(name);

    // Nothing to save, and both widths are there after a reload.
    await expect(page.getByRole("button", { name: /^Save/ })).toBeDisabled();
    await page.reload();
    await expect.poll(() => widthOf(heading)).toBe(fitted);
    await expect.poll(() => widthOf(name)).toBe(namesFitted);
});

test("Edit details and a deleted task wait for Save, and undo takes them back", async ({
    page,
}) => {
    // T-JM-96: nothing is saved from a task's menu until the record's Save.
    const professor = createAccount("professor", "Prof. Tidy Keeper");
    const ana = createStudent("Ana Tidy");
    const { classId } = createTeachingClass(professor, {
        code: "E2E305",
        name: "Tidy Subject",
        students: [ana],
        tasks: [
            { term: "prelim", criterionKey: "labs", title: "Lab 1", maxScore: 50 },
            { term: "prelim", criterionKey: "labs", title: "Lab 2", maxScore: 50 },
        ],
    });
    await signInTo(page, professor, "/professor/classes");
    await page.goto(`/professor/classes/${classId}?tab=scores`);
    const sheet = gridOf(page);
    const save = (n) => page.getByRole("button", { name: `Save ${n} change${n === 1 ? "" : "s"}` });

    await page.getByRole("button", { name: "Menu for Lab 2", exact: true }).click();
    await page.getByRole("menuitem", { name: "Delete task…" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete task" }).click();
    await expect(save(1)).toBeVisible();
    await expect(await cellIn(sheet, "title", "Lab 2")).toContainText("(deleted when you save)");

    // Undo and redo take the deletion back and forth, from the sheet.
    await (await cellIn(sheet, "Ana Tidy", "Lab 1")).click();
    await page.keyboard.press("Control+Z");
    await expect(save(0)).toBeDisabled();
    await page.keyboard.press("Control+Y");
    await expect(save(1)).toBeVisible();

    // The heading's menu from the keyboard, and on from the heading (T-JM-212).
    const heading = await cellIn(sheet, "title", "Lab 1");
    const details = page.getByRole("menuitem", { name: "Edit details…" });
    await heading.click();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(details).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(details).toHaveCount(0);
    await page.keyboard.press("ArrowDown");
    await expect(await cellIn(sheet, "Ana Tidy", "Lab 1")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Alt+ArrowDown");
    await expect(details).toBeFocused();
    await page.keyboard.press("Enter");
    const form = page.getByRole("dialog");
    await expect(form.getByLabel("Task name")).toBeFocused();
    await form.getByLabel("Task name").fill("Lab 1 · Forms");
    await form.getByLabel("Description (optional)").fill("Pairs");
    await form.getByRole("button", { name: "Done" }).click();
    await save(2).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    await page.reload();
    const again = gridOf(page);
    await expect(again.locator('[data-cell^="title|"]:has([title="Lab 1 · Forms"])')).toHaveCount(
        1,
    );
    await expect(again.locator('[data-cell^="title|"]:has([title="Lab 2"])')).toHaveCount(0);
});

test.describe("on a phone", () => {
    test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });

    test("the class record opens in full screen, and a second tap edits a cell in the bar", async ({
        page,
    }) => {
        const professor = createAccount("professor", "Prof. Phone Keeper");
        const ana = createStudent("Ana Phone");
        const { classId } = createTeachingClass(professor, {
            code: "E2E306",
            name: "Phone Subject",
            students: [ana],
            tasks: [{ term: "prelim", criterionKey: "labs", title: "Lab 1", maxScore: 50 }],
        });
        await signInTo(page, professor, "/professor/classes");
        await page.goto(`/professor/classes/${classId}?tab=scores`);
        const sheet = gridOf(page);
        await expect(page.getByRole("button", { name: "Full screen" })).toHaveAttribute(
            "aria-pressed",
            "true",
        );
        expect(await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth)).toBe(
            false,
        );

        // A tap chooses the cell without a text box (no keyboard); a second tap
        // edits it in the bar.
        const cell = await cellIn(sheet, "Ana Phone", "Lab 1");
        await cell.tap();
        await expect(cell.locator("input")).toHaveCount(0);
        await cell.tap();
        const bar = page.getByLabel("Ana Phone · Lab 1 · out of 50");
        await expect(bar).toBeFocused();
        await bar.fill("44");
        await page.getByRole("button", { name: "Done" }).tap();
        await expect.poll(() => shown(cell)).toBe("44");
        await page.getByRole("button", { name: "Save 1 change" }).tap();
        await expect(page.getByText("Saved.")).toBeVisible();
    });
});

test("class settings change the terms and outcomes, and attendance is taken", async ({ page }) => {
    const professor = createAccount("professor", "Prof. Settings Keeper");
    const student = createStudent("Cara Attend");
    const { classId } = createTeachingClass(professor, {
        code: "E2E304",
        name: "Settings Subject",
        students: [student],
    });
    await signInTo(page, professor, "/professor/classes");
    await page.goto(`/professor/classes/${classId}?tab=settings`);

    await page.getByLabel("Grading periods").selectOption({ label: "Term 1 to Term 3" });
    await page.getByLabel("School level").selectOption({ label: "College" });
    await expect(
        page.getByText("Suggested: the College template rules on Grade Rules."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Save grading" }).click();
    await expect(page.getByText("Changes saved.").first()).toBeVisible();

    await page.getByRole("button", { name: "Add an outcome" }).click();
    await page.getByRole("button", { name: "Save outcomes" }).click();
    await expect(page.getByText("Changes saved.").first()).toBeVisible();

    await page.getByRole("switch", { name: "Take attendance" }).click();
    await expect(page.getByLabel("An absence counts")).toHaveValue("1");
    await page.getByRole("button", { name: "Save attendance" }).click();
    await expect(page.getByText("Changes saved.").first()).toBeVisible();
    // Attendance has no tab of its own: it's on each term's sheet (T-JM-87).
    await expect(page.getByRole("tab", { name: "Attendance" })).toHaveCount(0);

    await page.getByRole("tab", { name: "Class record" }).click();
    await expect(page.getByRole("tab", { name: "Term 1" })).toBeVisible();
    await expect(page.getByText("No course outcomes yet")).toHaveCount(0);

    // The + date column adds today's session (T-JM-96); its date is changed in its header.
    const sheet = gridOf(page, "Term 1");
    await sheet.getByRole("columnheader", { name: /^Add today, / }).click();
    await page.keyboard.press("F2");
    await sheet.locator('[data-cell^="title|session:"] input').fill("2026-11-10");
    await page.keyboard.press("Enter");
    const mark = await cellIn(sheet, "Cara Attend", "2026-11-10");
    await typeInto(page, mark, "L");
    await expect.poll(() => shown(mark)).toBe("0.5");
    await page.getByRole("button", { name: "Save 2 changes" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await expect.poll(async () => shown(await cellIn(sheet, "Cara Attend", "Nov 10"))).toBe("0.5");
    await expect
        .poll(async () => shown(await cellIn(sheet, "Cara Attend", "Absences")))
        .toBe("0.5");
    await expect
        .poll(async () => shown(await cellIn(sheet, "Cara Attend", "Status")))
        .toBe("Active");
});
