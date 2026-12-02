// The professor's workspace against the real API (T-JM-79; spec/roles/professor.md):
// a class and its code, the roster, the grid with a pasted block, and the class's
// settings with attendance. Each test makes its own professor (and students) with
// testData.js, so none of them goes past the API's limits or changes the seed data.
import { expect, test } from "@playwright/test";
import { paste, signInTo } from "./helpers.js";
import {
    createAccount,
    createProfessorRule,
    createStudent,
    createTeachingClass,
} from "./testData.js";

// A professor of their own, signed in on their classes.
async function signInProfessor(page, name) {
    const email = createAccount("professor", name);
    createProfessorRule(email);
    await signInTo(page, email, "/professor/classes");
    return email;
}

// The card of one of the rule's criteria on the Scores tab.
function criterionCard(page, name) {
    return page
        .locator("[data-slot=card]")
        .filter({ has: page.getByRole("heading", { name, exact: true }) });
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

test("the roster adds a student by email, shows missing tasks, and removes them", async ({
    page,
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

    const email = page.getByLabel("Add a student by email");
    await email.fill("nobody-here@student.edu");
    await page.getByRole("button", { name: "Add student" }).click();
    await expect(page.getByText("No student account uses this email.")).toBeVisible();
    await email.fill(student);
    await page.getByRole("button", { name: "Add student" }).click();
    await expect(page.getByText("Rhea Roster was added to the class.")).toBeVisible();

    await page.getByRole("button", { name: "1 missing tasks for Rhea Roster" }).click();
    await expect(page.getByRole("dialog")).toContainText("Lab 1");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Remove Rhea Roster" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove student" }).click();
    await expect(page.getByText("No students yet")).toBeVisible();
});

test("the grid takes a pasted block, refuses a bad cell, saves, and keeps each change", async ({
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

    const labs = criterionCard(page, "Labs");
    await labs.getByRole("button", { name: "Add task" }).click();
    await labs.getByLabel("Task name").fill("Lab 1");
    await labs.getByLabel("Maximum score").fill("50");
    await labs.locator("form").getByRole("button", { name: "Add task" }).click();
    await expect(labs.getByText("Lab 1 (50)")).toBeVisible();

    const anaCell = labs.getByLabel("Lab 1 for Ana Grid");
    const benCell = labs.getByLabel("Lab 1 for Ben Grid");
    await paste(anaCell, "42\n51\n");
    await expect(anaCell).toHaveValue("42");
    await expect(benCell).toHaveValue("51");
    await expect(labs.getByText("Enter a score between 0 and 50.")).toBeVisible();
    await labs.getByRole("button", { name: "Save Labs scores" }).click();
    await expect(
        labs.getByText("Fix the marked cells, then save again. Nothing was saved."),
    ).toBeVisible();

    await anaCell.press("Enter");
    await expect(benCell).toBeFocused();
    await benCell.fill("48");
    await labs.getByRole("button", { name: "Save Labs scores" }).click();
    await expect(labs.getByText("Scores saved.")).toBeVisible();
    await expect(page.getByText("2 passed, 0 failed, pass rate 100%").first()).toBeVisible();

    await anaCell.fill("45");
    await labs.getByLabel("Reason for changing saved scores (optional)").fill("Rechecked");
    await labs.getByRole("button", { name: "Save Labs scores" }).click();
    await expect(labs.getByText("Scores saved.")).toBeVisible();
    await labs.getByRole("button", { name: "Changes to Lab 1 for Ana Grid" }).click();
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
    await expect(page.getByRole("tab", { name: "Attendance" })).toBeVisible();

    await page.getByRole("tab", { name: "Scores" }).click();
    await expect(page.getByRole("button", { name: "Term 1" }).first()).toBeVisible();
    await expect(page.getByText("No course outcomes yet")).toHaveCount(0);

    await page.getByRole("tab", { name: "Attendance" }).click();
    await expect(page.getByText("No sessions yet")).toBeVisible();
    await page.getByRole("button", { name: "Add session" }).click();
    await page
        .getByRole("group", { name: "Cara Attend's mark" })
        .getByRole("button", { name: "Late" })
        .click();
    await page.getByRole("button", { name: "Save marks" }).click();
    await expect(page.getByText("Marks saved.")).toBeVisible();
    await expect(page.getByText("0.5 absences (0 absent, 1 late)")).toBeVisible();
});
