// Subjects, scores and the sandbox (F4, F5, F7–F9; checklist H): add a
// subject, add a task, enter a score and see the grade change, keep the
// target and the sandbox plan across a reload, and remove the subject.
import { expect, test } from "@playwright/test";
import { SESSIONS, addSubject } from "./helpers.js";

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
    await page.getByRole("button", { name: "Add", exact: true }).click();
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
