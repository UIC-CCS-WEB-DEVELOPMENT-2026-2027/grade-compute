// The Privacy Notice and consent against the real API (F31, T-JM-128): an account
// from before the notice agrees to it once, and a student under 18 waits until
// their parent agrees on the emailed link. The forms' other cases are in the
// component tests and PrivacyConsentTest.php.
import { expect, test } from "@playwright/test";
import { agreeToNotice, newEmail, signInTo } from "./helpers.js";
import { askParentToAgree, createStudent, createStudentWithoutConsent } from "./testData.js";

// Names unique to this run.
const RUN = Date.now().toString(36).slice(-5);

test("an account from before the notice agrees to it before it opens", async ({ page }) => {
    const email = createStudentWithoutConsent(`Bea ${RUN}`);
    await signInTo(page, email, "/student/dashboard");
    await expect(page.getByRole("heading", { name: "Before you continue" })).toBeVisible();
    await expect(page.getByText("No subjects yet")).toHaveCount(0);

    const next = page.getByRole("button", { name: "Continue" });
    await next.click();
    await expect(page.getByText("Choose one.")).toBeVisible();
    await page.getByRole("radio", { name: "18 or older" }).click();
    await agreeToNotice(page);
    await next.click();
    await expect(page.getByText("No subjects yet").first()).toBeVisible();

    await page.reload();
    await expect(page.getByText("No subjects yet").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Before you continue" })).toHaveCount(0);
});

test("a student under 18 gets in once their parent agrees on the link", async ({
    page,
    browser,
}) => {
    const name = `Carlo ${RUN}`;
    const student = createStudent(name);
    const parentEmail = newEmail("guardian");
    const link = askParentToAgree(student, parentEmail);
    await signInTo(page, student, "/student/dashboard");
    await expect(
        page.getByRole("heading", { name: "Waiting for your parent or guardian" }),
    ).toBeVisible();
    await expect(page.getByText(parentEmail)).toBeVisible();

    // The link's key goes to the API in a request's body only, never in an address.
    const theirs = await (await browser.newContext()).newPage();
    const token = link.split("#token=")[1];
    const addresses = [];
    theirs.on("request", (request) =>
        addresses.push(`${request.url()} ${request.headers().referer ?? ""}`),
    );
    await theirs.goto(link);
    await expect(
        theirs.getByRole("heading", { name: "A student needs your agreement" }),
    ).toBeVisible();
    await expect(theirs.getByText(name)).toBeVisible();
    await expect(theirs).toHaveURL(/\/consent$/);
    await theirs.getByLabel("Your full name").fill(`Rosa ${RUN}`);
    await theirs.getByLabel("Your relationship to the student").fill("Mother");
    await theirs.getByRole("checkbox", { name: /parent or legal guardian/ }).click();
    await theirs.getByRole("button", { name: "I agree" }).click();
    await expect(theirs.getByRole("heading", { name: "Thank you" })).toBeVisible();
    expect(addresses.filter((address) => address.includes(token))).toEqual([]);
    await theirs.context().close();

    // Coming back to the tab asks again, without waiting for the half minute.
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByText("No subjects yet").first()).toBeVisible();
    await page.goto("/settings");
    await page.getByRole("tab", { name: "Account", exact: true }).click();
    await expect(
        page.getByText(/^Your parent or guardian agreed to the Privacy Notice/),
    ).toBeVisible();
});
