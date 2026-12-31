// Simple view (F29): turn it on, add a subject by hand, a task and a score, set
// a goal, and find them all in Standard after turning it off.
import { expect, test } from "@playwright/test";
import { newEmail, register } from "./helpers.js";

async function setSimpleView(page, on) {
    await page.goto("/settings");
    await page.getByRole("tab", { name: "Display", exact: true }).click();
    const toggle = page.getByRole("switch", { name: "Simple view" });
    await expect(toggle).toBeChecked({ checked: !on });
    await toggle.click();
    await expect(toggle).toBeChecked({ checked: on });
}

test("a subject, a score and a goal in Simple view, then in Standard", async ({ page }) => {
    await register(page, { name: "Simple Student", email: newEmail("simple") });
    await setSimpleView(page, true);

    // The menu changes at once.
    await expect(page.getByRole("link", { name: "My Goal" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Grade Rules" })).toHaveCount(0);

    // Home's next step leads to adding a subject by hand.
    await page.getByRole("link", { name: "Home" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Hi, Simple!" })).toBeVisible();
    await page.getByRole("link", { name: "Add a subject" }).click();
    await page.getByRole("button", { name: "I don't have a code" }).click();
    await page.getByLabel("Subject name").fill("Science");
    await page.getByLabel("Subject code").fill("SIM7");
    await page.getByLabel("Teacher").fill("Ana Lim");
    await page.getByLabel("Section").fill("7-A");
    await page.getByLabel("How is it graded?").selectOption({ index: 1 });
    await page.getByRole("button", { name: "Add my subject" }).click();

    // A task of my own, and its score.
    await page.getByRole("link", { name: "Open Science" }).click();
    await page.getByRole("button", { name: "Add my own task" }).first().click();
    await page.getByLabel("What is it called?").fill("Seatwork");
    await page.getByLabel("What is the highest score?").fill("20");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const score = page.getByRole("textbox", { name: /Seatwork/ });
    await score.fill("16");
    await page.getByRole("button", { name: /Save my score/ }).click();
    await expect(page.getByText("Score saved!")).toBeVisible();

    // My goal, still there after a reload.
    await page.getByRole("link", { name: "Plan my goal" }).click();
    await page.getByRole("button", { name: /^85/ }).click();
    await expect(page.getByText(/My goal 85%/)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: /^You need \d+/ })).toBeVisible();
    await expect(page.getByText("Your goal is saved.")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: /^85/, pressed: true })).toBeVisible();
    const address = new URL(page.url()).pathname.replace(/\/sandbox$/, "");

    // Standard has the same score and target.
    await setSimpleView(page, false);
    await expect(page.getByRole("link", { name: "My Goal" })).toHaveCount(0);
    await page.goto(address);
    await expect(page.getByLabel(/^Private score for .*Seatwork$/)).toHaveValue("16");
    await expect(page.getByLabel("Prelim target grade")).toHaveValue("85");
});
