// Shared steps for the end-to-end tests.
import { expect } from "@playwright/test";

export const PASSWORD = "Secret#123";

// The seed student (backend/database/seeders), only ever read by the tests.
export const SEED_STUDENT = { email: "ysa@student.edu", password: "password123" };

// The saved sessions the setup makes: the two students it registers, and the
// seed student, signed in once (the API allows 5 sign-ins a minute per email).
export const SESSIONS = {
    subjects: "e2e/.auth/subjects.json",
    account: "e2e/.auth/account.json",
    seed: "e2e/.auth/seed.json",
};

// The registered students' emails, for the tests that sign in by hand.
export const EMAILS = "e2e/.auth/emails.json";

// A new email each run, so the tests never meet an earlier run's accounts.
export function newEmail(name) {
    return `e2e-${name}-${Date.now()}@student.edu`;
}

export async function register(page, { name, email }) {
    await page.goto("/");
    await page.getByRole("button", { name: "Create an account" }).click();
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard$/);
}

export async function signIn(page, { email, password = PASSWORD }) {
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Log In" }).click();
}

// Adds a subject through the Add subject form on My Subjects.
export async function addSubject(page, code, name = "End-to-end Subject") {
    await page.goto("/student/subject?add=subject");
    await expect(page.getByRole("option").first()).toBeAttached();
    await page.getByLabel("Subject code").fill(code);
    await page.getByLabel("Subject name").fill(name);
    await page.getByLabel("Professor").fill("Prof. Test");
    await page.getByRole("button", { name: "Add Subject", exact: true }).click();
    await expect(page.getByRole("link", { name: `Open ${code}` })).toBeVisible();
}
