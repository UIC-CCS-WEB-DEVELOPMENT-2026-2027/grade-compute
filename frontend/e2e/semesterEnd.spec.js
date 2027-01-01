// The end of the semester against the real API (T-JM-124; spec/features.md F27
// and F28, spec/roles/professor.md §15 and §16), as one story: a student asks
// about a score with a photo, the professor can't release the grades until they
// acknowledge it, the student checks the grade under review, the professor
// corrects the score and finalizes, nobody can change anything, and reopening
// says why.
import { expect, test } from "@playwright/test";
import { cellIn, gridOf, signInTo, typeInto } from "./helpers.js";
import { createAccount, createStudent, createTeachingClass } from "./testData.js";

// A step that gets stuck says so at once, instead of using up the test's time.
test.use({ actionTimeout: 10_000 });

// A photo the browser draws itself, as a file to attach.
async function drawPhoto(page) {
    const base64 = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 2000;
        canvas.height = 1500;
        const context = canvas.getContext("2d");
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "black";
        context.font = "120px sans-serif";
        context.fillText("Lab 1: 45 / 50", 200, 400);
        return canvas.toDataURL("image/jpeg").split(",")[1];
    });
    return { name: "lab-1.jpg", mimeType: "image/jpeg", buffer: Buffer.from(base64, "base64") };
}

// Opens an address (the page's own by default) with answers fresh from the API:
// a page load may reuse answers younger than 30 seconds (services/apiCache.js),
// and the other account just changed them.
async function openFresh(page, url = page.url()) {
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(url);
}

test("a class goes from a question about a score to final grades, and back with a reason", async ({
    page: student,
    browser,
}) => {
    test.setTimeout(90_000);
    const professorEmail = createAccount("professor", "Prof. Term Closer");
    const studentEmail = createStudent("Tess Closing");
    createTeachingClass(professorEmail, {
        code: "E2E390",
        name: "Closing Subject",
        students: [studentEmail],
        tasks: [
            {
                term: "prelim",
                criterionKey: "labs",
                title: "Lab 1",
                maxScore: 50,
                scores: { [studentEmail]: 40 },
                ownScores: { [studentEmail]: 45 },
            },
            {
                term: "prelim",
                criterionKey: "exam",
                title: "Prelim Exam",
                maxScore: 100,
                scores: { [studentEmail]: 81 },
            },
        ],
    });
    const professor = await (await browser.newContext({ timezoneId: "Asia/Manila" })).newPage();

    // Opens another part of the class from the class record, which is in full
    // screen. Moving inside the app keeps the professor under the API's 60
    // requests a minute.
    async function leaveRecord(part) {
        await professor.getByRole("button", { name: "E2E390 BSIT-3C: the class's parts" }).click();
        await professor.getByRole("menuitem", { name: part }).click();
    }

    await test.step("the student asks about the score, with a photo", async () => {
        await signInTo(student, studentEmail, "/student/dashboard");
        await student.getByRole("link", { name: "Open E2E390" }).click();
        await student.getByRole("button", { name: /More for .*Lab 1/ }).click();
        await student.getByRole("menuitem", { name: "Ask about this score" }).click();
        const dialog = student.getByRole("dialog");
        await dialog.getByLabel("Details").fill("My paper says 45.");
        await expect(dialog.getByRole("switch", { name: /45\/50/ })).toBeChecked();
        await dialog.getByLabel("Add a photo or PDF").setInputFiles(await drawPhoto(student));
        await expect(dialog.getByText(/lab-1/)).toBeVisible();
        await dialog.getByRole("button", { name: "Send question" }).click();
        await expect(student.getByText("Sent", { exact: true })).toBeVisible();
    });

    await test.step("the grades can't be released before the professor reads it", async () => {
        await signInTo(professor, professorEmail, "/professor/classes");
        await professor
            .getByRole("main")
            .getByRole("link", { name: /E2E390/ })
            .click();
        await professor.getByRole("tab", { name: /^Final grades/ }).click();
        const question = professor.getByRole("listitem", { name: /^Tess Closing, / });
        await expect(question).toContainText("My paper says 45.");
        await expect(question).toContainText("45 / 50");
        await professor.getByRole("button", { name: "Release for review" }).click();
        await expect(
            professor.getByText("Acknowledge 1 question from your students first."),
        ).toBeVisible();

        await question.getByRole("button", { name: /^Open lab-1/ }).click();
        const photo = professor.getByRole("dialog").getByRole("img");
        await expect.poll(() => photo.evaluate((image) => image.naturalWidth)).toBe(1600);
        await professor.keyboard.press("Escape");
        await question.getByRole("button", { name: "Acknowledge" }).click();
        await expect(question.getByText("Acknowledged", { exact: true })).toBeVisible();

        await professor.getByRole("button", { name: "Release for review" }).click();
        await professor
            .getByRole("alertdialog")
            .getByRole("button", { name: "Release for review" })
            .click();
        await expect(professor.getByText("These grades are now under review.")).toBeVisible();
    });

    // Labs 60%, Exam 40%: 80 and 81 make 80.4; with 45 / 50, 86.4. Only Prelim has
    // scores, so Prelim's grade and the course's are the same number.
    await test.step("the student checks the grade under review", async () => {
        await openFresh(student);
        const grade = student.getByRole("region", { name: "Prelim grade, under review" });
        await expect(grade).toContainText("80.4");
        const course = student.getByRole("region", { name: "Final grade, under review" });
        // The card's own grade, not Prelim's entry under it.
        await expect(course.locator("strong")).toHaveText("80.4%");
        await expect(student.getByText("Seen by your professor")).toBeVisible();
        const review = student.getByRole("region", { name: "Your grade review" });
        await expect(review).toContainText("You entered 45 / 50 · Official score 40 / 50");
        await expect(review).toContainText("With your score, your Prelim grade would be 86.4%.");
        await student.goto(`${new URL(student.url()).pathname}/sandbox`);
        await expect(student.getByText("The sandbox is closed for this subject")).toBeVisible();
        await student.goBack();
    });

    await test.step("the professor corrects the score and finalizes", async () => {
        await professor.getByRole("tab", { name: "Class record" }).click();
        const cell = await cellIn(gridOf(professor), "Tess Closing", "Lab 1");
        await typeInto(professor, cell, "45");
        await professor.getByRole("button", { name: "Save 1 change" }).click();
        await expect(professor.getByText("Saved.")).toBeVisible();

        await leaveRecord("Final grades");
        await professor.getByRole("button", { name: "Finalize grades" }).click();
        const dialog = professor.getByRole("alertdialog");
        await expect(dialog).toContainText("1 question has no reply yet. It will be closed.");
        await dialog.getByRole("button", { name: "Finalize grades" }).click();
        await expect(professor.getByText("These grades are now finalized.")).toBeVisible();
    });

    await test.step("nobody can change anything", async () => {
        await professor.getByRole("tab", { name: "Class settings" }).click();
        await expect(
            professor.getByText(
                "The grades of this class are finalized. Reopen them to make changes.",
            ),
        ).toBeVisible();
        await expect(professor.getByRole("button", { name: /^Save/ })).toHaveCount(0);
        await professor.getByRole("button", { name: "Open Final grades" }).click();

        await openFresh(student);
        const grade = student.getByRole("region", { name: "Prelim grade", exact: true });
        await expect(grade).toContainText("86.4");
        const course = student.getByRole("region", { name: "Final grade", exact: true });
        await expect(course.locator("strong")).toHaveText("86.4%");
        await expect(
            student.getByText("The grades of this subject are finalized, so it can't be changed."),
        ).toBeVisible();
        await expect(student.getByLabel(/Private score for/)).toHaveCount(0);
        await expect(student.getByText("Closed when grades were finalized")).toBeVisible();
    });

    await test.step("reopening shows its reason to both", async () => {
        const reason = "The exam's bonus item was left out.";
        await professor.getByRole("button", { name: "Reopen grades" }).click();
        const dialog = professor.getByRole("alertdialog");
        await dialog.getByRole("button", { name: "Reopen grades" }).click();
        await expect(dialog.getByText("Give the reason. Your students see it.")).toBeVisible();
        await dialog.getByLabel("Reason").fill(reason);
        await dialog.getByRole("button", { name: "Reopen grades" }).click();
        await expect(professor.getByRole("list", { name: "History" })).toContainText(reason);

        await openFresh(student);
        const grade = student.getByRole("region", { name: "Prelim grade, under review" });
        await expect(grade).toContainText("Your professor reopened these grades on");
        await expect(grade).toContainText(reason);
        await expect(
            student.getByRole("region", { name: "Final grade, under review" }),
        ).toBeVisible();
    });
    await professor.context().close();
});
