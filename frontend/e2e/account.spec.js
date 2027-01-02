// Rules and Settings (F10, F14): duplicate a template, edit and delete the
// copy, change the profile and keep it, download the grades, and log out from Settings.
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { SESSIONS } from "./helpers.js";

test.describe("the seed student's grades", () => {
    test.use({ storageState: SESSIONS.seed });

    test("are downloaded as a CSV file, one row for each task (T-3)", async ({ page }) => {
        await page.goto("/settings");
        await page.getByRole("tab", { name: "Account Actions" }).click();
        const downloading = page.waitForEvent("download");
        await page.getByRole("button", { name: "Download your grades" }).click();
        const download = await downloading;
        expect(download.suggestedFilename()).toBe("compugrade-grades.csv");
        await expect(page.getByText("Your grades were downloaded.")).toBeVisible();

        const text = await readFile(await download.path(), "utf8");
        expect(text.startsWith("\uFEFFSemester,Academic year,Subject code")).toBe(true);
        const task = text
            .split("\r\n")
            .find((line) => line.includes("IT101") && /AT 1\b/.test(line));
        // Highest score, official score, no score of their own.
        expect(task).toContain(",Professor,20,18,,");
    });
});

test.use({ storageState: SESSIONS.account });

test("a template can only be duplicated, and the copy is the student's", async ({ page }) => {
    await page.goto("/student/rules");
    const template = page.locator("article", {
        has: page.getByRole("link", { name: "Standard IT Rule (70/30)", exact: true }),
    });
    await expect(template.getByRole("button", { name: /Delete/ })).toHaveCount(0);
    await template.getByRole("button", { name: "Duplicate" }).click();

    await expect(
        page.getByRole("heading", { level: 1, name: "Standard IT Rule (70/30) (Copy)" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel(/^Rule name/).fill("My E2E Rule");
    await page.getByRole("button", { name: "Save changes" }).click();
    // A copy asks before saving.
    await page.getByRole("dialog").getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Changes saved.")).toBeVisible();

    await page.getByRole("button", { name: /Delete/ }).click();
    await page.getByRole("button", { name: "Delete rule" }).click();
    await expect(page).toHaveURL(/\/student\/rules$/);
    await expect(page.getByRole("link", { name: "My E2E Rule" })).toHaveCount(0);
});

test("Settings keeps the profile, and Log Out signs out (B1)", async ({ page }) => {
    await page.goto("/settings");
    await page.getByRole("tab", { name: "Account", exact: true }).click();
    await page.getByLabel("Program / Course").fill("BS Information Technology");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Account details updated.")).toBeVisible();

    await page.reload();
    await page.getByRole("tab", { name: "Profile", exact: true }).click();
    await expect(page.getByText("BS Information Technology")).toBeVisible();

    await page.getByRole("tab", { name: "Account Actions" }).click();
    await page.getByRole("button", { name: "Log Out" }).click();
    await page.getByRole("button", { name: "Log Out" }).last().click();
    await expect(page.getByRole("button", { name: "Log In" })).toBeVisible();
});
