// Sign-in and registration (F1; checklist A): register, sign out, the
// incorrect-password message, and coming back to the page you were sent from.
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { EMAILS, PASSWORD, SEED_STUDENT, SESSIONS, newEmail, register, signIn } from "./helpers.js";

test("a new student registers, lands on an empty Dashboard and signs out", async ({ page }) => {
    await register(page, { name: "New Student", email: newEmail("register") });
    await expect(page.getByText("No grade history yet")).toBeVisible();
    await expect(page.getByText("No subjects yet").first()).toBeVisible();

    await page.getByRole("link", { name: "Logout" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/student/dashboard");
    await expect(page.getByRole("button", { name: "Log In" })).toBeVisible();
});

test("a wrong password says so without telling whether the account exists", async ({ page }) => {
    await page.goto("/");
    await signIn(page, { email: SEED_STUDENT.email, password: "not-the-password" });
    await expect(page.getByText("The email or password is incorrect.")).toBeVisible();
});

test("signing in goes back to the page and query the student was sent away from", async ({
    page,
}) => {
    const { subjects } = JSON.parse(await readFile(EMAILS, "utf8"));
    await page.goto("/student/rules?from=e2e");
    await expect(page.getByRole("button", { name: "Log In" })).toBeVisible();
    await signIn(page, { email: subjects, password: PASSWORD });
    await expect(page).toHaveURL(/\/student\/rules\?from=e2e$/);
    await expect(page.getByRole("heading", { name: "Grade computation rules" })).toBeVisible();
});

test.describe("the seed student", () => {
    test.use({ storageState: SESSIONS.seed });

    test("sees their official score locked (checklist H2)", async ({ page }) => {
        // The seed classes are in the First Semester 2026–2027, a past one since
        // January 2027, so it's chosen first: the lists open on the current semester.
        await page.goto("/student/subject");
        await page
            .getByLabel("View subjects by semester")
            .selectOption({ label: "First Semester · 2026–2027" });
        await page.getByRole("link", { name: "Open IT101" }).click();
        await expect(page.getByText("18 / 20").first()).toBeVisible();
        await expect(page.getByText("Locked · Official").first()).toBeVisible();
        await expect(page.getByLabel("Private score for AT 1 - Chapter 4 Quiz")).toHaveCount(0);
    });
});
