// Shared steps for the end-to-end tests.
import { expect } from "@playwright/test";

export const PASSWORD = "Maroon#123";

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
    await page.getByRole("radio", { name: "18 or older" }).click();
    await agreeToNotice(page);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard$/);
}

// Ticks "I have read the Privacy Notice and agree to it." (F31).
export async function agreeToNotice(page) {
    await page.getByRole("checkbox", { name: /I have read the Privacy Notice/ }).click();
}

export async function signIn(page, { email, password = PASSWORD }) {
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Log In" }).click();
}

// Signs in an account a test made (any role), and waits for its landing page.
export async function signInTo(page, email, landing) {
    await page.goto("/");
    await signIn(page, { email });
    await page.waitForURL(`**${landing}`);
}

// Pastes text into a field as a copy from a spreadsheet would (a paste event
// with the text in its clipboard data).
export async function paste(field, text) {
    await field.evaluate((input, value) => {
        const data = new DataTransfer();
        data.setData("text/plain", value);
        input.dispatchEvent(
            new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
        );
    }, text);
}

// Adds a subject through the Add subject form on My Subjects. The rule is
// chosen here: a student's first subject starts on none (F4).
export async function addSubject(page, code, name = "End-to-end Subject") {
    await page.goto("/student/subject?add=subject");
    await page.getByLabel("Subject code").fill(code);
    await page.getByLabel("Subject name").fill(name);
    await page.getByLabel("Professor").fill("Prof. Test");
    await page.getByLabel("Grading rule").selectOption("Standard IT Rule (70/30)");
    await page.getByRole("button", { name: "Add Subject", exact: true }).click();
    await expect(page.getByRole("link", { name: `Open ${code}` })).toBeVisible();
}

// The class record's grid for a term (T-JM-96).
export const gridOf = (page, term = "Prelim") => page.getByRole("grid", { name: `${term} sheet` });

// The class record's rows that aren't a student's.
const SHEET_ROWS = new Set(["title", "items", "passed", "failed", "rate", "attained"]);

// Only the rows and columns in view are drawn (T-JM-200): scrolls the grid along
// from its start until target is drawn. direction: "Top" (the rows) or "Left".
async function scrollTo(grid, target, direction) {
    if (await target.count()) return;
    const isAtEnd = (step) =>
        grid.evaluate(
            async (table, { direction, step }) => {
                const area = table.parentElement;
                const [scroll, size] = [
                    `scroll${direction}`,
                    direction === "Top" ? "Height" : "Width",
                ];
                area[scroll] = step === 0 ? 0 : area[scroll] + area[`client${size}`] / 2;
                await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 50)));
                return area[scroll] + area[`client${size}`] >= area[`scroll${size}`] - 1;
            },
            { direction, step },
        );
    for (let step = 0, atEnd = false; !atEnd; step += 1) {
        atEnd = await isAtEnd(step);
        if (await target.count()) return;
    }
}

// The cell under a column heading (a task's title, a date, "Absences") in a
// student's row, or in the "title", "items", "passed", "failed", "rate" or
// "attained" row.
export async function cellIn(grid, row, heading) {
    const head = grid.locator(`[data-cell^="title|"]:has([title="${heading}"])`).first();
    await scrollTo(grid, head, "Left");
    const column = (await head.getAttribute("data-cell")).split("|")[1];
    let rowId = row;
    if (!SHEET_ROWS.has(row)) {
        const name = grid.getByRole("rowheader", { name: row, exact: true });
        await scrollTo(grid, name, "Top");
        rowId = (await name.getAttribute("data-cell")).split("|")[0];
    }
    return grid.locator(`[data-cell="${rowId}|${column}"]`);
}

// Chooses a cell, types (which replaces it) and presses Enter, as a professor does.
export async function typeInto(page, cell, value) {
    await cell.click();
    await page.keyboard.type(value);
    await page.keyboard.press("Enter");
}
