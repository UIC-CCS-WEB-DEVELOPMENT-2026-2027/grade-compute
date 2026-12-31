// Finalizing grades against the real API (T-JM-124, T-JM-211; spec/features.md
// F27 and F28, spec/roles/professor.md §15 and §16). One story follows Prelim: a
// student asks about a score with a photo, the professor can't release it until
// they acknowledge the question, the student checks the grade under review, the
// professor corrects the score and finalizes, and Prelim is closed while Midterm
// stays open. Then reopening a finalized term says why, and finalizing every
// term makes the final grade final.
//
// The API allows 60 requests a minute per user, and each grade move reads again
// about everything the professor has open. So each test has its own professor,
// who starts on the class's Final grades tab, and what a test isn't about is
// made with testData.js.
import { expect, test } from "@playwright/test";
import { cellIn, gridOf, signIn, signInTo, typeInto } from "./helpers.js";
import { createAccount, createStudent, createTeachingClass, releaseTerms } from "./testData.js";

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

// Signs the professor in straight to a class's Final grades tab: the login page
// brings them back to the address they asked for.
async function openFinalGrades(professor, professorEmail, classId) {
    const address = `/professor/classes/${classId}?tab=grades`;
    await professor.goto(address);
    await signIn(professor, { email: professorEmail });
    await professor.waitForURL(`**${address}`);
}

// Presses a term's button on the Final grades tab and confirms it in the dialog,
// which has the same words.
async function moveTerm(professor, action, done) {
    await professor.getByRole("button", { name: action }).click();
    await professor.getByRole("alertdialog").getByRole("button", { name: action }).click();
    await expect(professor.getByText(done)).toBeVisible();
}

// The student's term buttons on Subject Detail.
const termButton = (page, term) =>
    page.getByRole("group", { name: "Term" }).getByRole("button", { name: new RegExp(`^${term}`) });

test("Prelim goes from a question about a score to final, while Midterm stays open", async ({
    page: student,
    browser,
}) => {
    test.setTimeout(90_000);
    const professorEmail = createAccount("professor", "Prof. Term Closer");
    const studentEmail = createStudent("Tess Closing");
    const { classId } = createTeachingClass(professorEmail, {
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
            { term: "midterm", criterionKey: "labs", title: "Midterm Lab", maxScore: 20 },
        ],
    });
    const professor = await (await browser.newContext({ timezoneId: "Asia/Manila" })).newPage();

    // Opens another part of the class from the class record, which is in full
    // screen. Moving inside the app costs fewer requests than a page load.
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

    await test.step("Prelim can't be released before the professor reads it", async () => {
        await openFinalGrades(professor, professorEmail, classId);
        const question = professor.getByRole("listitem", { name: /^Tess Closing, / });
        await expect(question).toContainText("My paper says 45.");
        await expect(question).toContainText("45 / 50");
        await professor.getByRole("button", { name: "Release Prelim for review" }).click();
        await expect(
            professor.getByText("Acknowledge 1 question from your students first."),
        ).toBeVisible();

        await question.getByRole("button", { name: /^Open lab-1/ }).click();
        const photo = professor.getByRole("dialog").getByRole("img");
        await expect.poll(() => photo.evaluate((image) => image.naturalWidth)).toBe(1600);
        await professor.keyboard.press("Escape");
        await question.getByRole("button", { name: "Acknowledge" }).click();
        await expect(question.getByText("Acknowledged", { exact: true })).toBeVisible();

        await moveTerm(professor, "Release Prelim for review", "Prelim is now under review.");
    });

    // Labs 60%, Exam 40%: 80 and 81 make 80.4; with 45 / 50, 86.4. Only Prelim has
    // scores, so Prelim's grade and the course's are the same number.
    await test.step("the student checks the grade under review", async () => {
        await openFresh(student);
        const grade = student.getByRole("region", { name: "Prelim grade, under review" });
        await expect(grade).toContainText("80.4");
        const course = student.getByRole("region", { name: "Final grade so far" });
        // The card's own grade, not Prelim's entry under it.
        await expect(course.locator("strong")).toHaveText("80.4%");
        await expect(student.getByText("Seen by your professor")).toBeVisible();
        const review = student.getByRole("region", { name: "Your grade review" });
        await expect(review).toContainText("You entered 45 / 50 · Official score 40 / 50");
        await expect(review).toContainText("With your score, your Prelim grade would be 86.4%.");
        await student.goto(`${new URL(student.url()).pathname}/sandbox?term=prelim`);
        await expect(student.getByText("The sandbox is closed for Prelim")).toBeVisible();
        await expect(student.getByRole("link", { name: "Plan Midterm" })).toBeVisible();
        await student.goBack();
    });

    await test.step("the professor corrects the score and finalizes Prelim", async () => {
        await professor.getByRole("tab", { name: "Class record" }).click();
        // The record opens on the latest term with tasks.
        await professor.getByRole("tab", { name: /^Prelim/ }).click();
        const cell = await cellIn(gridOf(professor), "Tess Closing", "Lab 1");
        await typeInto(professor, cell, "45");
        await professor.getByRole("button", { name: "Save 1 change" }).click();
        await expect(professor.getByText("Saved.")).toBeVisible();

        await leaveRecord("Final grades");
        await professor.getByRole("button", { name: "Finalize Prelim" }).click();
        const dialog = professor.getByRole("alertdialog");
        await expect(dialog).toContainText("1 question has no reply yet. It will be closed.");
        await dialog.getByRole("button", { name: "Finalize Prelim" }).click();
        await expect(professor.getByText("Prelim is now finalized.")).toBeVisible();
    });

    await test.step("Prelim is closed, and Midterm is still open", async () => {
        await professor.getByRole("tab", { name: "Class record" }).click();
        await professor.getByRole("tab", { name: /^Prelim.*finalized/ }).click();
        const cell = await cellIn(gridOf(professor), "Tess Closing", "Lab 1");
        await typeInto(professor, cell, "50");
        await expect(
            professor.getByText("Prelim is finalized. Reopen it to make changes."),
        ).toBeVisible();
        // Refused: still 45, with its mark for the change made before.
        await expect(cell).toContainText("45");
        await leaveRecord("Final grades");

        await openFresh(student);
        await termButton(student, "Prelim").click();
        const grade = student.getByRole("region", { name: "Prelim grade", exact: true });
        await expect(grade).toContainText("86.4");
        const course = student.getByRole("region", { name: "Final grade so far" });
        await expect(course.locator("strong")).toHaveText("86.4%");
        await expect(
            student.getByText("Prelim is finalized, so it can't be changed."),
        ).toBeVisible();
        await expect(student.getByText("Closed when grades were finalized")).toBeVisible();

        await termButton(student, "Midterm").click();
        const score = student.getByLabel("Private score for Midterm Lab");
        await score.fill("18");
        await score.press("Enter");
        await expect(student.getByText("Saving…")).toBeHidden();
        await openFresh(student);
        await expect(score).toHaveValue("18");
    });

    await professor.context().close();
});

test("reopening a finalized term shows its reason to both", async ({ page: student, browser }) => {
    test.setTimeout(90_000);
    const professorEmail = createAccount("professor", "Prof. Term Reopener");
    const studentEmail = createStudent("Rey Reopening");
    const { classId } = createTeachingClass(professorEmail, {
        code: "E2E392",
        name: "Reopened Subject",
        students: [studentEmail],
        tasks: [
            {
                term: "prelim",
                criterionKey: "exam",
                title: "Prelim Exam",
                maxScore: 100,
                scores: { [studentEmail]: 81 },
            },
        ],
    });
    releaseTerms(classId, professorEmail, ["prelim"], { finalize: true });
    const professor = await (await browser.newContext({ timezoneId: "Asia/Manila" })).newPage();
    const reason = "The exam's bonus item was left out.";

    await test.step("the professor reopens it, with a reason", async () => {
        await openFinalGrades(professor, professorEmail, classId);
        await professor.getByRole("button", { name: "Reopen Prelim" }).click();
        const dialog = professor.getByRole("alertdialog");
        await dialog.getByRole("button", { name: "Reopen Prelim" }).click();
        await expect(dialog.getByText("Give the reason. Your students see it.")).toBeVisible();
        await dialog.getByLabel("Reason").fill(reason);
        await dialog.getByRole("button", { name: "Reopen Prelim" }).click();
        const history = professor.getByRole("list", { name: "History" });
        await expect(history).toContainText("Prelim: Finalized → Under review");
        await expect(history).toContainText(reason);
    });

    await test.step("the student reads why", async () => {
        await signInTo(student, studentEmail, "/student/dashboard");
        await student.getByLabel("Open E2E392").click();
        const grade = student.getByRole("region", { name: "Prelim grade, under review" });
        await expect(grade).toContainText("Your professor reopened these grades on");
        await expect(grade).toContainText(reason);
        await expect(student.getByRole("region", { name: "Final grade so far" })).toBeVisible();
    });
    await professor.context().close();
});

test("finalizing every term makes the final grade final", async ({ page: student, browser }) => {
    test.setTimeout(90_000);
    const professorEmail = createAccount("professor", "Prof. Whole Semester");
    const studentEmail = createStudent("Fe Finishing");
    // One exam each term: 80, 90 and 85, which average 85.
    const { classId } = createTeachingClass(professorEmail, {
        code: "E2E391",
        name: "Finished Subject",
        students: [studentEmail],
        tasks: [
            ["prelim", "Prelim Exam", 80],
            ["midterm", "Midterm Exam", 90],
            ["finals", "Final Exam", 85],
        ].map(([term, title, score]) => ({
            term,
            criterionKey: "exam",
            title,
            maxScore: 100,
            scores: { [studentEmail]: score },
        })),
    });
    releaseTerms(classId, professorEmail, ["prelim", "midterm", "finals"]);
    const professor = await (await browser.newContext({ timezoneId: "Asia/Manila" })).newPage();

    await test.step("the professor finalizes each term", async () => {
        await openFinalGrades(professor, professorEmail, classId);
        for (const term of ["Prelim", "Midterm", "Finals"]) {
            await professor.getByRole("button", { name: `Finalize ${term}` }).click();
            const dialog = professor.getByRole("alertdialog");
            await expect(dialog).toContainText(`This locks the ${term} grades`);
            // Only the last term's dialog says it.
            await expect(
                dialog.getByText("Every term is then final, so the final grade is too."),
            ).toHaveCount(term === "Finals" ? 1 : 0);
            await dialog.getByRole("button", { name: `Finalize ${term}` }).click();
            await expect(professor.getByText(`${term} is now finalized.`)).toBeVisible();
        }
        await professor.getByRole("tab", { name: "Class settings" }).click();
        await expect(
            professor.getByText(
                "The grades of this class are finalized. Reopen them to make changes.",
            ),
        ).toBeVisible();
        await expect(professor.getByRole("button", { name: /^Save/ })).toHaveCount(0);
    });

    await test.step("the student reads the final grade", async () => {
        await signInTo(student, studentEmail, "/student/dashboard");
        await student.getByRole("link", { name: "Open E2E391" }).click();
        const course = student.getByRole("region", { name: "Final grade", exact: true });
        await expect(course.locator("strong")).toHaveText("85%");
        await expect(
            student.getByText("The grades of this subject are finalized, so it can't be changed."),
        ).toBeVisible();
    });
    await professor.context().close();
});
