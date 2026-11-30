// Registers the two students the other tests sign in as, signs the seed
// student in once, and saves the sessions. Two students, so neither goes
// past the API's 60 requests a minute.
import { writeFile } from "node:fs/promises";
import { test as setup } from "@playwright/test";
import { EMAILS, SEED_STUDENT, SESSIONS, newEmail, register, signIn } from "./helpers.js";

const emails = { subjects: newEmail("subjects"), account: newEmail("account") };

setup("register a student for subjects, scores and the sandbox", async ({ page }) => {
    await register(page, { name: "Subjects Student", email: emails.subjects });
    await page.context().storageState({ path: SESSIONS.subjects });
});

setup("register a student for rules and Settings", async ({ page }) => {
    await register(page, { name: "Account Student", email: emails.account });
    await page.context().storageState({ path: SESSIONS.account });
    await writeFile(EMAILS, JSON.stringify(emails));
});

setup("sign in the seed student", async ({ page }) => {
    await page.goto("/");
    await signIn(page, SEED_STUDENT);
    await page.waitForURL("**/student/dashboard");
    await page.context().storageState({ path: SESSIONS.seed });
});
