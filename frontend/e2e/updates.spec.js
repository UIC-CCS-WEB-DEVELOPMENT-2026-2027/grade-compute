// Recent Updates, the bell and the menu beside the name, against the real API
// (T-1, T-2; spec/features.md F2a and F13). The professor's side is made with
// testData.js: these tests are about what the student sees of it.
import { expect, test } from "@playwright/test";
import { signInTo } from "./helpers.js";
import { createAccount, createStudent, createTeachingClass, releaseTerms } from "./testData.js";

const DASHBOARD = "/student/dashboard";

// A class with one scored task in Prelim and one in Midterm, and Prelim's grades
// released: two updates, as the scores are of the same day.
function createClassWithNews(studentEmail, code) {
    const professorEmail = createAccount("professor", "Prof. News Giver");
    const task = (term, title, score) => ({
        term,
        criterionKey: "labs",
        title,
        maxScore: 50,
        scores: { [studentEmail]: score },
    });
    const { classId } = createTeachingClass(professorEmail, {
        code,
        name: "News Subject",
        students: [studentEmail],
        tasks: [task("prelim", "Lab 1", 40), task("midterm", "Lab 2", 45)],
    });
    releaseTerms(classId, professorEmail, ["prelim"]);
    return { classId, professorEmail };
}

const bell = (page) => page.getByRole("button", { name: /^Recent Updates/ });
const list = (page) => page.getByRole("dialog", { name: "Recent Updates" });

test("the bell shows what is new until it is opened, on every device", async ({
    page,
    browser,
}) => {
    const student = createStudent("Nina News");
    createClassWithNews(student, "E2E401");
    await signInTo(page, student, DASHBOARD);

    await expect(bell(page)).toHaveAccessibleName("Recent Updates, 2 new");
    const card = page.getByRole("region", { name: "Recent Updates" });
    await expect(card.getByRole("link")).toHaveText([
        /^Your Prelim grade in E2E401 is ready to check\./,
        /^2 new scores in E2E401: Lab 1 and Lab 2\./,
    ]);

    await bell(page).click();
    await expect(list(page).getByRole("link")).toHaveCount(2);
    await expect(bell(page)).toHaveAccessibleName("Recent Updates");

    const phone = await (await browser.newContext()).newPage();
    await signInTo(phone, student, DASHBOARD);
    await expect(
        phone.getByRole("region", { name: "Recent Updates" }).getByRole("link"),
    ).toHaveCount(2);
    await expect(bell(phone)).toHaveAccessibleName("Recent Updates");
    await phone.context().close();
});

test("an update opens its subject at the task or the term, also from that subject's page", async ({
    page,
}) => {
    const student = createStudent("Omar Opens");
    createClassWithNews(student, "E2E402");
    await signInTo(page, student, DASHBOARD);

    await bell(page).click();
    await list(page)
        .getByRole("link", { name: /2 new scores in E2E402/ })
        .click();
    await expect(page).toHaveURL(/\/student\/subject\/\d+\?term=prelim$/);
    await expect(list(page)).toBeHidden();
    const row = page.locator("[data-task-id]", { hasText: "Lab 1" });
    await expect(row).toBeFocused();

    // From Midterm, the update about Prelim changes the term without leaving the page.
    const term = page.getByRole("group", { name: "Term" });
    await term.getByRole("button", { name: /^Midterm/ }).click();
    await expect(page).toHaveURL(/term=midterm$/);
    await bell(page).click();
    await list(page)
        .getByRole("link", { name: /Your Prelim grade in E2E402/ })
        .click();
    await expect(page).toHaveURL(/term=prelim$/);
    await expect(term.getByRole("button", { name: /^Prelim/ })).toHaveAttribute(
        "aria-pressed",
        "true",
    );
});

test("the menu beside the name opens Settings and Help, and logs out", async ({ page }) => {
    await signInTo(page, createStudent("Mia Menu"), DASHBOARD);
    const choose = async (name) => {
        await page.getByRole("button", { name: "Open profile menu" }).click();
        await page.getByRole("menuitem", { name }).click();
    };

    await choose("Settings");
    await expect(page).toHaveURL(/\/settings$/);
    await choose("Help");
    await expect(page).toHaveURL(/\/help$/);
    await choose("Log out");
    await expect(page.getByRole("button", { name: "Log In" })).toBeVisible();
});
