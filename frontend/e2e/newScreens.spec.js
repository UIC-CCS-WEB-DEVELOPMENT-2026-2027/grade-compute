// The four screens of T-JM-52 to T-JM-55 against the real API (T-JM-57):
// joining a professor's class by its code (F3, F4), answering a proposed
// link (F3), the official score changes on Subject Detail (F7), and Parents
// and guardians in Settings (F14). Each test signs in a student of its own,
// made with testData.js, so none of them goes past the API's limits.
import { expect, test } from "@playwright/test";
import { addSubject, signIn } from "./helpers.js";
import {
    addOwnTasks,
    createParentRequest,
    createProfessorClass,
    createScoreChanges,
    createStudent,
    proposeLink,
} from "./testData.js";

async function signInAs(page, name) {
    const email = createStudent(name);
    await page.goto("/");
    await signIn(page, { email });
    await page.waitForURL("**/student/dashboard");
    return email;
}

async function openJoinForm(page) {
    await page.goto("/student/subject");
    await page.getByRole("button", { name: "+ Add subject" }).click();
    await page.getByRole("tab", { name: "Join with a class code" }).click();
}

async function findClass(page, code) {
    await page.getByLabel("Class code").fill(code);
    await page.getByRole("button", { name: "Find class" }).click();
}

test("a student joins a professor's class with its code", async ({ page }) => {
    await signInAs(page, "Join Student");
    const { joinCode } = createProfessorClass("E2E201", "Joined by Code");
    await openJoinForm(page);

    await findClass(page, "ZZZZ2222");
    await expect(
        page.getByText("This code isn't valid. Ask your professor for a new one."),
    ).toBeVisible();

    await findClass(page, joinCode.toLowerCase());
    await expect(page.getByRole("heading", { name: "Joined by Code" })).toBeVisible();
    await expect(page.getByText("Prof. Elena Reyes")).toBeVisible();
    await page.getByRole("button", { name: "Join class" }).click();
    await expect(page.getByRole("link", { name: "Open E2E201" })).toBeVisible();

    await openJoinForm(page);
    await findClass(page, joinCode);
    await expect(page.getByText("You're already in this class.")).toBeVisible();
});

test("joining merges the tasks of a subject the student added themselves", async ({ page }) => {
    const email = await signInAs(page, "Link Student");
    await addSubject(page, "E2E202");
    addOwnTasks(email, "E2E202", [
        ["quiz #1", 20, 18],
        ["Long test", 50, 41],
        ["Practice set", 10, 9],
    ]);
    const { joinCode } = createProfessorClass("E2E202", "Linked by Code", [
        ["Quiz 1", 20],
        ["Prelim Long Test", 60],
    ]);
    await openJoinForm(page);
    await findClass(page, joinCode);

    const link = page.getByRole("region", { name: "Link E2E202 to Prof. Elena Reyes's class" });
    await expect(link.getByText("Merged (1)")).toBeVisible();
    await expect(link.getByText("quiz #1 · 18/20")).toBeVisible();
    await expect(link.getByText("Your targets carry over.")).toBeVisible();
    const longTest = link.getByLabel("Long test · 41/50 (Prelim)");
    const pairing = await longTest.getByRole("option", { name: /^Prelim Long Test/ }).textContent();
    await longTest.selectOption(pairing);
    await link.getByLabel("Practice set · 9/10 (Prelim)").selectOption("Remove");
    await page.getByRole("button", { name: "Link and join" }).click();

    const open = page.getByRole("link", { name: "Open E2E202" });
    await expect(open).toHaveCount(1);
    await expect(page.getByRole("row").filter({ hasText: "E2E202" })).toContainText(
        "Prof. Elena Reyes",
    );
    await open.click();
    await expect(page.getByText("Quiz 1", { exact: true })).toHaveCount(1);
    await expect(page.getByText("Prelim Long Test", { exact: true })).toHaveCount(1);
    await expect(page.getByText("quiz #1", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Practice set")).toHaveCount(0);
});

test("a student links one proposed subject and declines another", async ({ context }) => {
    const setupPage = await context.newPage();
    const email = await signInAs(setupPage, "Requests Student");
    await addSubject(setupPage, "E2E203", "Proposed and Linked");
    await addSubject(setupPage, "E2E204", "Proposed and Declined");
    proposeLink(email, "E2E203");
    proposeLink(email, "E2E204");

    // The links were proposed outside the app, which reuses a read for 30
    // seconds in its tab (spec/api.md §6). A new tab reads them fresh.
    await setupPage.close();
    const page = await context.newPage();
    await page.goto("/student/subject");
    const card = page.getByRole("region", { name: "Requests awaiting verification" });
    const linked = card.getByRole("listitem").filter({ hasText: "E2E203" });
    const declined = card.getByRole("listitem").filter({ hasText: "E2E204" });
    await expect(linked.getByText("Link proposed")).toBeVisible();
    await expect(declined.getByText("Link proposed")).toBeVisible();

    await linked.getByRole("button", { name: "Link it" }).click();
    await expect(linked).toHaveCount(0);
    await expect(page.getByRole("row").filter({ hasText: "E2E203" })).toContainText(
        "Prof. Elena Reyes",
    );

    await declined.getByRole("button", { name: "Decline" }).click();
    await expect(declined.getByText("Waiting", { exact: true })).toBeVisible();
    await expect(declined.getByRole("button")).toHaveCount(0);
});

test("Subject Detail lists the official score changes, newest first", async ({ page }) => {
    const email = await signInAs(page, "History Student");
    const { enrolmentId } = createScoreChanges(email, "E2E205", "Scores That Changed");

    await page.goto(`/student/subject/${enrolmentId}`);
    const history = page.getByRole("region", { name: "Official score changes" });
    const changes = history.getByRole("listitem");
    await expect(changes).toHaveCount(2);
    await expect(changes.nth(0)).toContainText("Changed from 16 to 17");
    await expect(changes.nth(1)).toContainText("Changed from 18 to 16");
    await expect(changes.nth(1)).toContainText("Item 4 was marked twice.");
    await expect(changes.nth(0)).toContainText("Quiz on loops");
    await expect(changes.nth(0)).toContainText("Prof. Elena Reyes");
});

test("Settings manages parents and guardians", async ({ page }) => {
    const email = await signInAs(page, "Guardians Student");
    createParentRequest(email, "Rosa Allowed");
    createParentRequest(email, "Ben Declined");
    createParentRequest(email, "Lito Removed", "approved");

    await page.goto("/settings");
    await page.getByRole("tab", { name: "Account", exact: true }).click();
    const section = page.getByRole("region", { name: "Parents and guardians" });
    const request = (name) => section.getByRole("listitem").filter({ hasText: name });

    // Links and requests.
    await expect(
        request("Rosa Allowed").getByText(
            "Rosa Allowed asks to see your official grades as your mother.",
        ),
    ).toBeVisible();
    await request("Rosa Allowed").getByRole("button", { name: "Allow" }).click();
    await expect(request("Rosa Allowed").getByText("Linked", { exact: true })).toBeVisible();
    await request("Ben Declined").getByRole("button", { name: "Decline" }).click();
    await expect(request("Ben Declined").getByText("Not approved")).toBeVisible();
    await request("Lito Removed")
        .getByRole("button", { name: "Remove Lito Removed's link" })
        .click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Yes, remove" }).click();
    await expect(request("Lito Removed")).toHaveCount(0);

    // A link code, shown once.
    await section.getByRole("button", { name: "Create a link code" }).click();
    await expect(section.getByText(/^[A-Z0-9]{8}$/)).toBeVisible();
    await expect(section.getByText(/^Works until /)).toBeVisible();

    // Guardian details: add, change, remove.
    await section.getByRole("button", { name: "Add a guardian" }).click();
    const form = section.getByRole("form", { name: "Add a guardian" });
    await form.getByLabel("Full name").fill("Rosa Allowed");
    await form.getByLabel("Relationship").fill("Mother");
    await form.getByLabel("Email").fill("rosa.allowed@example.com");
    await form.getByRole("button", { name: "Add guardian" }).click();
    const guardian = request("rosa.allowed@example.com");
    await expect(guardian).toContainText("Mother");

    await guardian.getByRole("button", { name: "Change Rosa Allowed's details" }).click();
    const change = section.getByRole("form", { name: "Change Rosa Allowed's details" });
    await change.getByLabel("Relationship").fill("Guardian");
    await change.getByRole("button", { name: "Save changes" }).click();
    await expect(request("rosa.allowed@example.com")).toContainText("Guardian");

    await request("rosa.allowed@example.com")
        .getByRole("button", { name: "Remove Rosa Allowed's details" })
        .click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Yes, remove" }).click();
    await expect(section.getByText("No guardian details yet")).toBeVisible();
});
