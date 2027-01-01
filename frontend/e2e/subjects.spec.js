// Subjects, scores and the sandbox (F4, F5, F7–F9; checklist H): add a
// subject, add a task, enter a score and see the grade change, keep the
// target and the sandbox plan across a reload, and remove the subject.
import { expect, test } from "@playwright/test";
import { SESSIONS, addSubject, newEmail, register, signInTo } from "./helpers.js";
import { createStudent } from "./testData.js";

test.use({ storageState: SESSIONS.subjects });

test("a subject from adding it to removing it", async ({ page }) => {
    await addSubject(page, "E2E101");

    // A second subject with the same code this semester is refused by the API.
    await page.getByRole("button", { name: "+ Add subject" }).click();
    await page.getByLabel("Subject code").fill("e2e101");
    await page.getByLabel("Subject name").fill("Again");
    await page.getByLabel("Professor").fill("Prof. Test");
    await page.getByRole("button", { name: "Add Subject", exact: true }).click();
    await expect(
        page.getByText("You already have a subject with that code this semester."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    // A custom task and a score: the expected grade appears.
    await page.getByRole("link", { name: "Open E2E101" }).click();
    const expected = page.getByLabel(/^Expected grade:/);
    await expect(expected).toHaveAttribute("aria-label", "Expected grade: no grade yet");
    await page.getByRole("button", { name: "Add custom task", exact: true }).click();
    await page.getByLabel("Sandbox task name").fill("Recitation");
    await page.getByLabel("Maximum score").fill("25");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const score = page.getByLabel(/^Private score for .*Recitation$/);
    await expect(score).toBeVisible();

    // A decimal is refused as it is typed (checklist H5).
    await score.fill("12.5");
    await expect(page.getByText("Enter a score between 0 and 25.")).toBeVisible();
    await score.fill("20");
    await score.press("Enter");
    await expect(expected).not.toHaveAttribute("aria-label", "Expected grade: no grade yet");

    // The score and a new target are kept after a reload.
    const target = page.getByLabel("Prelim target grade");
    await target.fill("85");
    await target.press("Enter");
    await expect(page.getByText("Saving…")).toHaveCount(0);
    await page.reload();
    await expect(page.getByLabel(/^Private score for .*Recitation$/)).toHaveValue("20");
    await expect(page.getByLabel("Prelim target grade")).toHaveValue("85");

    // Reloaded while a score is still being saved, the page shows it once the
    // server is done: here it gets the save only after the new page has read
    // the old score.
    let savedLate;
    await page.route("**/api/enrolments/*/scores/*", (route) => {
        savedLate = new Promise((resolve) => {
            setTimeout(() => resolve(route.fetch()), 2_000);
        });
    });
    await score.fill("23");
    const sent = page.waitForRequest((request) => request.method() === "PUT");
    await score.press("Enter");
    await sent;
    await page.reload();
    await expect(score).toHaveValue("20");
    expect((await savedLate).status()).toBe(200);
    await expect(score).toHaveValue("23", { timeout: 6_000 });
    await page.unroute("**/api/enrolments/*/scores/*");

    // The sandbox keeps its plan across a reload.
    await page.getByRole("link", { name: "Target grade sandbox" }).click();
    const upcoming = page.getByLabel(/^Upcoming AT tasks/);
    await upcoming.fill("3");
    await expect(page.getByText("Saving…")).toBeVisible();
    await expect(page.getByText("Saving…")).toHaveCount(0);
    await page.reload();
    await expect(page.getByLabel(/^Upcoming AT tasks/)).toHaveValue("3");

    // Remove it from the sidebar.
    await page.goto("/student/subject");
    await page
        .getByRole("button", { name: /^Remove E2E101 - End-to-end Subject from your subjects$/ })
        .click({ force: true });
    await page.getByRole("button", { name: "Yes, remove it" }).click();
    await expect(page.getByRole("link", { name: "Open E2E101" })).toHaveCount(0);
});

// Each with a student of its own: the one above is close to the API's 60
// requests a minute by now.
test.describe("a new student", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    // Two tasks and their scores without leaving the form (F8, T-JM-189).
    test("adds tasks with their scores one after another", async ({ page }) => {
        await register(page, { name: "Quick Student", email: newEmail("quick") });
        await addSubject(page, "E2E189");
        await page.getByRole("link", { name: "Open E2E189" }).click();
        await page.getByRole("button", { name: "Add custom task", exact: true }).click();

        const name = page.getByLabel("Sandbox task name");
        await name.fill("Seatwork 1");
        await page.getByLabel("Maximum score").fill("20");
        await page.getByLabel("Your score (optional)").fill("15");
        await page.getByRole("button", { name: "Save and add another" }).click();
        await expect(page.getByLabel(/^Private score for .*Seatwork 1$/)).toHaveValue("15");
        await expect(name).toBeFocused();
        await expect(name).toHaveValue("");

        await page.keyboard.type("Seatwork 2");
        await page.getByLabel("Maximum score").fill("20");
        await page.getByLabel("Your score (optional)").fill("17");
        await page.getByRole("button", { name: "Save", exact: true }).click();
        await expect(page.getByLabel(/^Private score for .*Seatwork 2$/)).toHaveValue("17");
        await expect(name).toHaveCount(0);
        await expect(page.getByLabel("Expected grade: 80.00 percent")).toBeVisible();

        await expect(page.getByText("Saving…")).toHaveCount(0);
        await page.reload();
        await expect(page.getByLabel(/^Private score for .*Seatwork 1$/)).toHaveValue("15");
        await expect(page.getByLabel(/^Private score for .*Seatwork 2$/)).toHaveValue("17");
    });

    // Without a term in the address, each screen opens on the last one with a
    // score (F2, F7, F9; T-JM-188).
    test("the last term with a score opens first", async ({ page }) => {
        await register(page, { name: "Term Student", email: newEmail("term") });
        await addSubject(page, "E2E188");
        await page.getByRole("link", { name: "Open E2E188" }).click();
        const terms = page.getByRole("group", { name: "Term", exact: true });
        await expect(terms.getByRole("button", { name: "Prelim", pressed: true })).toBeVisible();

        await terms.getByRole("button", { name: "Midterm" }).click();
        await page.getByRole("button", { name: "Add custom task", exact: true }).click();
        await page.getByLabel("Sandbox task name").fill("Recitation");
        await page.getByLabel("Maximum score").fill("25");
        await page.getByLabel("Your score (optional)").fill("20");
        await page.getByRole("button", { name: "Save", exact: true }).click();
        await expect(page.getByLabel(/^Private score for .*Recitation$/)).toHaveValue("20");
        await expect(page.getByLabel(/^Expected grade:/)).not.toHaveAttribute(
            "aria-label",
            "Expected grade: no grade yet",
        );

        const menu = page.getByRole("navigation").first();
        await menu.getByRole("link", { name: "Dashboard" }).click();
        await expect(page.getByRole("heading", { name: "Midterm Grade History" })).toBeVisible();

        // Your next step can link to the subject too.
        const subjects = page.getByRole("region", { name: "Enrolled Subjects" });
        await subjects.getByRole("link", { name: "Open E2E188" }).click();
        await expect(page).toHaveURL(/\/student\/subject\/\d+$/);
        await expect(terms.getByRole("button", { name: "Midterm", pressed: true })).toBeVisible();

        await page.goto(`${page.url()}/sandbox`);
        await expect(terms.getByRole("button", { name: "Midterm", pressed: true })).toBeVisible();
        await expect(page.getByRole("link", { name: "Back" })).toHaveAttribute(
            "href",
            /\?term=midterm$/,
        );
    });

    // The goal for the final grade is saved, and so is the target it sets (F9,
    // T-JM-193, T-JM-214). In the student's own subject the target stays put.
    test("plans the whole course from the sandbox", async ({ page }) => {
        await register(page, { name: "Course Student", email: newEmail("course") });
        await addSubject(page, "E2E193");
        await page.getByRole("link", { name: "Open E2E193" }).click();
        await page.getByRole("link", { name: "Target grade sandbox" }).click();

        const course = page.getByRole("region", { name: "Whole course" });
        const goal = course.getByLabel("What final grade do you want?");
        await expect(goal).toHaveValue("75");
        await expect(course).toContainText(
            "You need an average of 75% in Prelim, Midterm, and Finals.",
        );
        await goal.fill("82.5");
        await goal.press("Enter");
        await expect(course).toContainText("You need an average of 82.5%");

        await course.getByRole("button", { name: "Use as my Prelim target" }).click();
        await expect(course).toContainText("Your Prelim target is 82.5%.");
        await expect(course).not.toContainText("by itself");
        await expect(page.getByText("Saving…")).toBeVisible();
        await expect(page.getByText("Saving…")).toHaveCount(0);
        await page.reload();
        await expect(page.getByLabel("Prelim target grade")).toHaveValue("82.5");
        await expect(goal).toHaveValue("82.5");
    });

    // One thing to do, which follows what the student did last (F2, T-JM-190).
    test("the Dashboard says the next step", async ({ page }) => {
        await register(page, { name: "Step Student", email: newEmail("step") });
        const step = page.getByRole("region", { name: "Your next step" });
        await expect(step).toContainText("Add your first subject.");
        await step.getByRole("button", { name: "Add subject" }).click();
        await expect(page.getByLabel("Subject code")).toBeFocused();

        await addSubject(page, "E2E190");
        await page.goto("/student/dashboard");
        await expect(step).toContainText("Add your first score.");
        await step.getByRole("link", { name: "Open E2E190" }).click();
        await page.getByRole("button", { name: "Add custom task", exact: true }).click();
        await page.getByLabel("Sandbox task name").fill("Recitation");
        await page.getByLabel("Maximum score").fill("25");
        await page.getByLabel("Your score (optional)").fill("10");
        await page.getByRole("button", { name: "Save", exact: true }).click();
        await expect(page.getByLabel("Expected grade: 40.00 percent")).toBeVisible();

        await page.getByRole("navigation").first().getByRole("link", { name: "Dashboard" }).click();
        await expect(step).toContainText("E2E190 is below passing. See what you need.");
        await step.getByRole("link", { name: "Open the sandbox" }).click();
        await expect(page).toHaveURL(/\/student\/subject\/\d+\/sandbox$/);
    });

    // The scores stay, wherever the tasks go (F7, T-JM-191). This student isn't
    // registered here: the API allows 5 registrations a minute.
    test("moves a subject to another rule and back", async ({ page }) => {
        await signInTo(page, createStudent("Rule Student"), "/student/dashboard");
        await addSubject(page, "E2E191");
        await page.getByRole("link", { name: "Open E2E191" }).click();
        await page.getByRole("button", { name: "Add custom task", exact: true }).click();
        await page.getByLabel("Sandbox task name").fill("Seatwork");
        await page.getByLabel("Maximum score").fill("20");
        await page.getByLabel("Your score (optional)").fill("16");
        await page.getByRole("button", { name: "Save", exact: true }).click();
        const score = page.getByLabel(/^Private score for .*Seatwork$/);
        await expect(score).toHaveValue("16");

        const dialog = page.getByRole("dialog");
        const change = async (rule, criterion) => {
            await page.getByRole("button", { name: "Change rule" }).click();
            await dialog.getByLabel("New rule").selectOption(rule);
            await dialog.getByLabel(/Seatwork/).selectOption(criterion);
            await dialog.getByRole("button", { name: "Change rule" }).click();
            await expect(dialog).toHaveCount(0);
        };
        const deped = "DepEd: English, Filipino, Math, Science, AP, GMRC/VE (from SY 2027–2028)";

        await change(deped, "Performance Tasks");
        await expect(page.getByLabel(/^Private score for Performance Tasks/)).toHaveValue("16");
        await expect(page.getByLabel("Expected grade: 80.00 percent")).toBeVisible();

        await change("Standard IT Rule (70/30)", "Don't count these");
        await expect(score).toHaveCount(0);
        await expect(page.getByLabel("Expected grade: no grade yet")).toBeVisible();

        await change("Standard IT Rule (70/30) (now)", "Exam");
        await page.reload();
        await expect(score).toHaveValue("16");
        await expect(page.getByLabel("Expected grade: 80.00 percent")).toBeVisible();
    });
});
