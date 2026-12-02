// The parent's portal against the real API (T-JM-79; spec/roles/parent.md): asking
// to link a student with a link code, and reading a linked student's official
// subjects, read-only. Each test makes its own parent with a set link variant (a
// new parent's is random) and its own student with testData.js, so the seed data
// is never changed.
import { expect, test } from "@playwright/test";
import { signInTo } from "./helpers.js";
import {
    createAccount,
    createLinkCode,
    createOwnSubject,
    createParentLink,
    createStudent,
    createTeachingClass,
} from "./testData.js";

// Names unique to this run, as the administrator's lists are shared.
const RUN = Date.now().toString(36).slice(-5);

test("a parent asks to link a student with a link code, then waits for the school", async ({
    page,
}) => {
    const student = `Leo ${RUN}`;
    const parent = createAccount("parent", `Lara ${RUN}`, { variant: "code" });
    const { code } = createLinkCode(createStudent(student));
    await signInTo(page, parent, "/parent");
    await expect(page.getByText("No linked students yet")).toBeVisible();

    const form = page.getByRole("form", { name: "Link a student" });
    await expect(form.getByLabel("Student number")).toHaveCount(0);
    await form.getByRole("button", { name: "Send request" }).click();
    await expect(form.getByText("Relationship is required.")).toBeVisible();
    await form.getByLabel("Relationship").fill("Mother");
    await form.getByLabel("Link code").fill("ZZZZ2222");
    await form.getByRole("button", { name: "Send request" }).click();
    await expect(
        form.getByText("This code isn't valid. Ask the student for a new one."),
    ).toBeVisible();

    await form.getByLabel("Link code").fill(code.toLowerCase());
    await form.getByRole("button", { name: "Send request" }).click();
    await expect(form.getByText("Request sent. The school will check it.")).toBeVisible();
    const request = page.getByRole("listitem").filter({ hasText: student });
    await expect(request).toContainText("as Mother");
    await expect(request).toContainText("Waiting for the school to confirm");
});

test("a linked parent reads a student's official subjects, read-only, and removes the link", async ({
    page,
}) => {
    const student = `Mia ${RUN}`;
    const parent = createAccount("parent", `Nora ${RUN}`, { variant: "code" });
    const studentEmail = createStudent(student);
    createTeachingClass(createAccount("professor", `Prof. Portal ${RUN}`), {
        code: "E2E501",
        name: "Seen by Parents",
        students: [studentEmail],
        tasks: [
            {
                term: "prelim",
                criterionKey: "labs",
                title: "Lab 1",
                maxScore: 50,
                scores: { [studentEmail]: 42 },
            },
            {
                term: "prelim",
                criterionKey: "exam",
                title: "Prelim Exam",
                maxScore: 100,
                scores: { [studentEmail]: 81 },
            },
            { term: "midterm", criterionKey: "labs", title: "Lab 2", maxScore: 50 },
        ],
    });
    createOwnSubject(studentEmail, "E2E502", "The Student's Own");
    createParentLink(parent, studentEmail, "approved");
    await signInTo(page, parent, "/parent");

    // The card: this semester's official subjects only, with the final grade so far.
    const main = page.getByRole("main");
    await expect(main.getByText("E2E501")).toBeVisible();
    await expect(main.getByText("82.8%").first()).toBeVisible();
    await expect(main.getByText("E2E502")).toHaveCount(0);

    // One subject, read-only, term by term.
    await main.getByRole("link", { name: student }).click();
    await expect(page).toHaveURL(/\/parent\/students\/\d+/);
    await page.getByRole("link", { name: "View grades for E2E501" }).click();
    await expect(main.getByText("42 / 50")).toBeVisible();
    await expect(main.getByText("81 / 100")).toBeVisible();
    await expect(main.getByText(/82\.8/).first()).toBeVisible();
    await expect(main.getByRole("textbox")).toHaveCount(0);
    await main.getByRole("button", { name: "Midterm" }).click();
    await expect(main.getByText("Lab 2")).toBeVisible();
    await expect(main.getByText("No score yet")).toBeVisible();

    // A student who isn't theirs.
    await page.goto("/parent/students/999999999");
    await expect(page.getByText("This student isn't available")).toBeVisible();

    // Removing the link.
    await page.goto("/parent");
    await page.getByRole("button", { name: `Remove the link with ${student}` }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove link" }).click();
    await expect(page.getByText("No linked students yet")).toBeVisible();
});
