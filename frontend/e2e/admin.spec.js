// The administrator's workspace against the real API (T-JM-79; spec/roles/admin.md):
// approving a new professor, deciding verification requests, an account's status
// and temporary password, and parent links. Each test makes its own administrator
// and accounts with testData.js, named for this run, so the lists it reads always
// hold its own records first and the seed data is never changed.
import { expect, test } from "@playwright/test";
import { PASSWORD, newEmail, signIn, signInTo } from "./helpers.js";
import {
    createAccount,
    createOwnSubject,
    createParentLink,
    createStudent,
    createTeachingClass,
} from "./testData.js";

// Names unique to this run: the lists show every earlier run's records too.
const RUN = Date.now().toString(36).slice(-5);

async function signInAdmin(page, name) {
    const email = createAccount("admin", `${name} ${RUN}`);
    await signInTo(page, email, "/admin");
    return email;
}

test("a new professor waits for approval until an administrator approves them", async ({
    page,
    browser,
}) => {
    const name = `Prof. Waiting ${RUN}`;
    await page.goto("/");
    await page.getByRole("button", { name: "Create an account" }).click();
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Email", { exact: true }).fill(newEmail("professor-waiting"));
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm password").fill(PASSWORD);
    await page.getByRole("radio", { name: "Professor" }).click();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("heading", { name: "Waiting for approval" })).toBeVisible();
    await expect(
        page.getByText("Your professor account is waiting for an administrator's approval."),
    ).toBeVisible();

    const context = await browser.newContext();
    const admin = await context.newPage();
    await signInAdmin(admin, "Admin Approver");
    await expect(
        admin.getByRole("link", { name: /Professors waiting for approval/ }),
    ).toBeVisible();
    await admin.goto("/admin/professors");
    await admin.getByRole("button", { name: `Approve ${name}` }).click();
    await expect(admin.getByText(`${name} can now use the professor workspace.`)).toBeVisible();
    await expect(admin.getByRole("button", { name: `Approve ${name}` })).toHaveCount(0);
    await context.close();

    await page.reload();
    await expect(page).toHaveURL(/\/professor\/classes$/);
    await expect(page.getByRole("heading", { name: "Classes", level: 1 })).toBeVisible();
});

test("an administrator links one request to a professor's class and rejects another", async ({
    page,
}) => {
    const student = `Rita ${RUN}`;
    const professor = `Prof. Link ${RUN}`;
    const email = createStudent(student);
    createOwnSubject(email, "E2E401", "Requests Linked");
    createOwnSubject(email, "E2E402", "Requests Rejected");
    createTeachingClass(createAccount("professor", professor), {
        code: "E2E401",
        name: "Requests Linked",
    });
    await signInAdmin(page, "Admin Requests");
    await page.goto("/admin/requests");

    await page.getByRole("button", { name: `Link ${student}'s E2E401` }).click();
    const dialog = page.getByRole("dialog", { name: "Link to a professor's class" });
    await dialog.getByRole("button", { name: "Propose link" }).click();
    await expect(dialog.getByText("Choose a class.")).toBeVisible();
    await dialog.getByRole("radio", { name: new RegExp(professor) }).click();
    await dialog.getByRole("button", { name: "Propose link" }).click();
    await expect(dialog).toHaveCount(0);
    const linked = page.getByRole("listitem").filter({ hasText: student }).filter({
        hasText: "E2E401",
    });
    await expect(linked.getByText("Link proposed")).toBeVisible();

    await page.getByRole("button", { name: `Reject ${student}'s E2E402` }).click();
    const reject = page.getByRole("dialog", { name: "Reject E2E402?" });
    await reject.getByRole("button", { name: "Reject request" }).click();
    await expect(reject.getByText("Write a note for the student.")).toBeVisible();
    await reject.getByLabel("Note for the student").fill("Your professor's class isn't here yet.");
    await reject.getByRole("button", { name: "Reject request" }).click();
    const rejected = page.getByRole("listitem").filter({ hasText: student }).filter({
        hasText: "E2E402",
    });
    await expect(rejected.getByText("Not verified")).toBeVisible();
    await expect(rejected).toContainText("Your professor's class isn't here yet.");
});

test("an administrator deactivates, reactivates and sets a temporary password", async ({
    page,
    browser,
}) => {
    const name = `Ivy ${RUN}`;
    const email = createStudent(name);
    await signInAdmin(page, "Admin Accounts");
    await page.goto("/admin/accounts");
    await page.getByLabel("Name or email").fill(email);
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("link", { name: new RegExp(name) }).click();
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();

    await page.getByRole("button", { name: "Deactivate", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Deactivate account" }).click();
    await expect(page.getByRole("button", { name: "Reactivate", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Reactivate", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Reactivate account" }).click();
    await expect(page.getByRole("button", { name: "Deactivate", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Temporary password" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Temporary password").fill("Temp#Pass2026");
    await dialog.getByRole("button", { name: "Set temporary password" }).click();
    await expect(
        page.getByText("They must choose a new password when they next sign in."),
    ).toBeVisible();

    // The student signs in with it and must choose a new password first.
    const context = await browser.newContext();
    const studentPage = await context.newPage();
    await studentPage.goto("/");
    await signIn(studentPage, { email, password: "Temp#Pass2026" });
    await expect(studentPage.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
    await context.close();
});

test("an administrator approves and rejects parent links, then removes one", async ({ page }) => {
    const student = `Sol ${RUN}`;
    const approved = `Paz ${RUN}`;
    const rejectedParent = `Pia ${RUN}`;
    const email = createStudent(student);
    createParentLink(createAccount("parent", approved), email);
    createParentLink(createAccount("parent", rejectedParent), email);
    await signInAdmin(page, "Admin Links");
    await page.goto("/admin/parent-links");

    await page.getByRole("button", { name: `Approve ${approved}` }).click();
    await expect(
        page.getByText(`${approved} can now follow ${student}'s official grades.`),
    ).toBeVisible();
    await page.getByRole("button", { name: `Reject ${rejectedParent}` }).click();
    const reject = page.getByRole("dialog", { name: `Reject ${rejectedParent}'s request?` });
    await reject.getByLabel("Note for the parent").fill("We couldn't match the guardian record.");
    await reject.getByRole("button", { name: "Reject request" }).click();
    await expect(page.getByText(`${rejectedParent}'s request was rejected.`)).toBeVisible();

    await page.goto("/admin/accounts");
    await page.getByLabel("Name or email").fill(email);
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("link", { name: new RegExp(student) }).click();
    await page.getByRole("button", { name: `Remove the link with ${approved}` }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove link" }).click();
    await expect(page.getByText(`The link with ${approved} was removed.`)).toBeVisible();

    await page.goto("/admin/activity");
    await expect(page.getByRole("main")).toContainText(approved);
});
