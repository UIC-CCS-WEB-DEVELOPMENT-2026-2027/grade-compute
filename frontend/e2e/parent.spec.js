// The parent's portal against the real API (T-JM-79, T-JM-115, T-JM-195;
// spec/roles/parent.md): linking a student with their link, a code or their
// agreement, and reading a linked student's official subjects, read-only. Each
// test makes its own parent and student with testData.js, so the seed data is
// never changed.
import { expect, test } from "@playwright/test";
import { PASSWORD, agreeToNotice, newEmail, signInTo } from "./helpers.js";
import {
    createAccount,
    createGuardianDetails,
    createLinkCode,
    createOwnSubject,
    createParentLink,
    createStudent,
    createTeachingClass,
} from "./testData.js";

// Names unique to this run.
const RUN = Date.now().toString(36).slice(-5);

test("a parent without an account opens a student's link, registers and is linked", async ({
    page,
    browser,
}) => {
    const student = `Ana ${RUN}`;
    await signInTo(page, createStudent(student), "/student/dashboard");
    await page.goto("/settings?section=parents");
    const section = page.getByRole("region", { name: "Parents and guardians" });
    await section.getByRole("button", { name: "Create a link" }).click();
    await expect(section.getByRole("img", { name: "QR code of the link" })).toBeVisible();
    const link = await section.getByText(/\/link#code=[A-Z0-9]{8}$/).textContent();

    const theirs = await (await browser.newContext()).newPage();
    // The code stays in the browser: no request has it until the parent sends the form.
    const code = link.split("#code=")[1];
    const asked = [];
    theirs.on("request", (request) =>
        asked.push(
            `${request.url()} ${request.headers().referer ?? ""} ${request.postData() ?? ""}`,
        ),
    );
    await theirs.goto(link);
    await expect(theirs.getByRole("radio", { name: "Parent" })).toBeChecked();
    await theirs.getByLabel("Full name").fill(`Rita ${RUN}`);
    await theirs.getByLabel("Email", { exact: true }).fill(newEmail("parent"));
    await theirs.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await theirs.getByLabel("Confirm password").fill(PASSWORD);
    await agreeToNotice(theirs);
    await theirs.getByRole("button", { name: "Create account" }).click();

    const form = theirs.getByRole("form", { name: "Link a student" });
    await expect(form.getByRole("textbox", { name: "Link code" })).toHaveValue(code);
    await expect(theirs).toHaveURL(/\/parent$/);
    await expect(form.getByLabel("Relationship")).toBeFocused();
    expect(asked.filter((request) => request.includes(code))).toEqual([]);
    await form.getByLabel("Relationship").fill("Mother");
    await form.getByRole("button", { name: "Link student" }).click();
    await expect(
        form.getByText("Linked. You can now follow this student's official grades."),
    ).toBeVisible();
    await expect(theirs.getByRole("main").getByRole("link", { name: student })).toBeVisible();
    await theirs.context().close();
});

test("a link code links a parent at once", async ({ page }) => {
    const student = `Leo ${RUN}`;
    const parent = createAccount("parent", `Lara ${RUN}`);
    const { code } = createLinkCode(createStudent(student));
    await signInTo(page, parent, "/parent");
    await expect(page.getByText("No linked students yet")).toBeVisible();

    const form = page.getByRole("form", { name: "Link a student" });
    await expect(form.getByRole("radio", { name: "Link code" })).toBeChecked();
    await expect(form.getByLabel("Student number", { exact: true })).toHaveCount(0);
    const link = form.getByRole("button", { name: "Link student" });
    await link.click();
    await expect(form.getByText("Relationship is required.")).toBeVisible();
    await form.getByLabel("Relationship").fill("Mother");
    await form.getByRole("textbox", { name: "Link code" }).fill("ZZZZ2222");
    await link.click();
    await expect(
        form.getByText("This code isn't valid. Ask the student for a new one."),
    ).toBeVisible();

    await form.getByRole("textbox", { name: "Link code" }).fill(code.toLowerCase());
    await link.click();
    await expect(
        form.getByText("Linked. You can now follow this student's official grades."),
    ).toBeVisible();
    await page.getByRole("main").getByRole("link", { name: student }).click();
    await expect(page.getByRole("heading", { name: student })).toBeVisible();
});

test("a guardian-details request opens the portal once the student allows it", async ({
    page,
    browser,
}) => {
    const student = `Ben ${RUN}`;
    const parentName = `Olga ${RUN}`;
    const parent = createAccount("parent", parentName);
    const studentEmail = createStudent(student);
    createGuardianDetails(studentEmail, { name: parentName, email: parent, number: `N-${RUN}` });
    await signInTo(page, parent, "/parent");

    const form = page.getByRole("form", { name: "Link a student" });
    await form.getByRole("radio", { name: "Guardian details" }).click();
    await form.getByLabel("Relationship").fill("Mother");
    await form.getByLabel("Student number", { exact: true }).fill(`N-${RUN}`);
    await form.getByLabel("Your full name").fill(parentName);
    await form.getByLabel("Your email").fill(parent);
    await form.getByRole("button", { name: "Send request" }).click();
    await expect(form.getByText("Request sent. The student will check it.")).toBeVisible();
    // Until the student agrees: the number the parent typed, not the student's name.
    await expect(
        page.getByRole("listitem").filter({ hasText: `Student number N-${RUN}` }),
    ).toContainText("Waiting for the student to confirm");
    await expect(page.getByText(student)).toHaveCount(0);
    await expect(page.getByText("No linked students yet")).toBeVisible();

    const theirs = await (await browser.newContext()).newPage();
    await signInTo(theirs, studentEmail, "/student/dashboard");
    // The request waits above their subjects too.
    await theirs.getByRole("link", { name: `Review ${parentName}'s request` }).click();
    const request = theirs
        .getByRole("region", { name: "Parents and guardians" })
        .getByRole("listitem")
        .filter({ hasText: parentName });
    await request.getByRole("button", { name: "Allow" }).click();
    await expect(request.getByText("Linked", { exact: true })).toBeVisible();
    await theirs.context().close();

    // A new tab: this one reuses the API's answers for 30 seconds, even on a reload.
    const later = await page.context().newPage();
    await later.goto("/parent");
    await later.getByRole("main").getByRole("link", { name: student }).click();
    await expect(later.getByRole("heading", { name: student })).toBeVisible();
});

test("a linked parent reads a student's official subjects, read-only, and removes the link", async ({
    page,
}) => {
    const student = `Mia ${RUN}`;
    const parent = createAccount("parent", `Nora ${RUN}`);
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

    // The card: this semester's official subjects only, with the grade so far and the
    // new scores.
    const main = page.getByRole("main");
    const subject = main.getByRole("link", { name: "E2E501 Seen by Parents" });
    await expect(subject).toContainText("82.8%");
    await expect(subject).toContainText("Grade so far");
    await expect(main.getByText("E2E502")).toHaveCount(0);
    await expect(main.getByRole("heading", { name: "New scores" })).toBeVisible();
    await main.getByRole("link", { name: "E2E501 · Prelim Exam" }).click();
    await expect(page).toHaveURL(/\?subject=\d+&term=prelim$/);
    await expect(main.getByText("81 / 100")).toBeVisible();
    await expect(main.getByText("Grade so far")).toBeVisible();
    await expect(main.getByText("Final grade")).toHaveCount(0);

    // The card opens a subject too.
    await page.goto("/parent");
    await subject.click();
    await expect(main.getByText("42 / 50")).toBeVisible();

    // One subject, read-only, term by term.
    await page.goto("/parent");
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
