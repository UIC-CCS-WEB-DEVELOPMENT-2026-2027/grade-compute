// Recent Updates, the bell and the menu beside the name, against the real API
// (T-1, T-2, T-JM-214; spec/features.md F2a, F9 and F13). The professor's side is made with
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

// The goal for the course is 85%. Prelim counts as 92% with the student's draft
// score on Lab 1, and is 80% once it's final, so the other terms need 87.5%
// instead of 81.5%.
test("a final term moves the target that follows the goal, and asks about a typed one", async ({
    page: firstPage,
}) => {
    test.setTimeout(60_000);
    let page = firstPage;
    const student = createStudent("Gina Goal");
    const professorEmail = createAccount("professor", "Prof. Final Term");
    const { classId } = createTeachingClass(professorEmail, {
        code: "E2E403",
        name: "Goal Subject",
        students: [student],
        tasks: [
            {
                term: "prelim",
                criterionKey: "exam",
                title: "Prelim Exam",
                maxScore: 100,
                scores: { [student]: 80 },
            },
            { term: "prelim", criterionKey: "labs", title: "Lab 1", maxScore: 50 },
        ],
    });
    const course = firstPage.getByRole("region", { name: "Whole course" });
    const openTerm = (name) =>
        page
            .getByRole("group", { name: "Term" })
            .getByRole("button", { name: new RegExp(`^${name}`) })
            .click();
    const target = (term) => page.getByLabel(`${term} target grade`);

    await test.step("the student plans the course", async () => {
        await signInTo(page, student, DASHBOARD);
        await page.getByLabel("Open E2E403").click();
        await page.getByRole("link", { name: "Target grade sandbox" }).click();
        await page.getByLabel("Draft score for Lab 1").fill("50");
        const goal = course.getByLabel("What final grade do you want?");
        await goal.fill("85");
        await goal.press("Enter");

        await openTerm("Midterm");
        await expect(course).toContainText(
            "Sets your Midterm target to 81.5%, to reach your goal of 85% for the course. It changes by itself when a term's grade becomes final, and we'll tell you.",
        );
        await course.getByRole("button", { name: "Use as my Midterm target" }).click();
        await expect(course).toContainText(
            "Your Midterm target is 81.5%. It changes by itself to fit your goal of 85%.",
        );

        await openTerm("Finals");
        await target("Finals").fill("80");
        await target("Finals").press("Enter");
        await expect(course).toContainText("You set this target yourself");
        await expect(page.getByText("Saving…")).toBeVisible();
        await expect(page.getByText("Saving…")).toHaveCount(0);
    });

    releaseTerms(classId, professorEmail, ["prelim"], { finalize: true });

    // In a new tab: a reload shows what the tab read in the last 30 seconds.
    await test.step("the sandbox opens on the target that moved", async () => {
        const address = page.url().replace("finals", "midterm");
        page = await page.context().newPage();
        const moved = page.waitForResponse(
            (response) =>
                response.request().method() === "PATCH" && /terms\/midterm$/.test(response.url()),
        );
        await page.goto(address);
        await expect(target("Midterm")).toHaveValue("87.5");
        expect((await moved).ok()).toBe(true);
    });

    await test.step("the bell tells it, and asks about the other", async () => {
        await bell(page).click();
        const told =
            "Your Prelim grade in E2E403 is final: 80%. To reach 85%, you now need an average of 87.5% in Midterm and Finals. Your Midterm target changed from 81.5% to 87.5%.";
        await expect(list(page)).toContainText(told);
        await expect(list(page)).toContainText("Change your Finals target from 80% to 87.5%?");
        await list(page).getByRole("button", { name: "Change to 87.5%" }).click();
        await expect(list(page)).toContainText(
            `${told} Your Finals target changed from 80% to 87.5%.`,
        );
        await expect(list(page).getByRole("button", { name: /^(Change|Keep)/ })).toHaveCount(0);
    });

    await test.step("both are kept", async () => {
        await page.reload();
        await expect(target("Midterm")).toHaveValue("87.5");
        await openTerm("Finals");
        await expect(target("Finals")).toHaveValue("87.5");
        await page.goto(DASHBOARD);
        await expect(page.getByRole("region", { name: "Recent Updates" })).toContainText(
            "Your Finals target changed from 80% to 87.5%.",
        );
    });
});

test("the menu beside the name opens Settings and Help, and logs out", async ({ page }) => {
    await signInTo(page, createStudent("Mia Menu"), DASHBOARD);
    const choose = async (name) => {
        await page.getByRole("button", { name: "Open profile menu" }).click();
        await page.getByRole("menuitem", { name }).click();
    };

    // Each page has its own header, so its menu is there once its title is.
    const title = page.getByRole("heading", { level: 1 });

    await choose("Settings");
    await expect(page).toHaveURL(/\/settings$/);
    await expect(title).toHaveText("Settings");
    await choose("Help");
    await expect(page).toHaveURL(/\/help$/);
    await expect(title).toHaveText("Help");
    await choose("Log out");
    await expect(page.getByRole("button", { name: "Log In" })).toBeVisible();
});
