// @vitest-environment jsdom
// A class's Final grades tab (spec/roles/professor.md §15, T-JM-120, T-JM-211):
// where the grades are, the scores still missing, the one next action with its
// confirmation, a move refused because another tab made it, and the history.
// A class with one period has one card and names no term; with more, each term
// has its own card and moves on its own.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { FinalGradesTab } from "./FinalGradesTab";

setupBrowserTests();

const CLASS = {
    id: 4,
    subjectCode: "CS301",
    programSection: "BSCS-3A",
    gradingPeriods: "whole-course",
    studentCount: 5,
};
const THREE_PERIODS = { ...CLASS, gradingPeriods: "prelim-midterm-finals" };
const ENTERING = {
    status: "entering",
    releasedAt: null,
    reviewUntil: null,
    finalizedAt: null,
    missingScores: [],
    history: [],
    unacknowledgedQuestions: 0,
    unansweredQuestions: 0,
};
const NO_QUESTIONS = { data: [], error: null, reload: () => {} };
const RELEASED = {
    from: "entering",
    to: "under_review",
    reason: null,
    changedBy: "Prof. Reyes",
    changedAt: "2026-11-10T02:00:00.000000Z",
};
const REVIEW = {
    ...ENTERING,
    status: "under_review",
    releasedAt: "2026-11-10T02:00:00.000000Z",
    reviewUntil: "2026-11-20",
    history: [RELEASED],
};
const FINALIZED = {
    ...REVIEW,
    status: "finalized",
    finalizedAt: "2026-11-21T02:00:00.000000Z",
};

function renderTab(grades, { routes = {}, ...props } = {}) {
    let current = grades;
    const answer = (next) => () => {
        current = next;
        return { data: next };
    };
    const server = fakeApi({
        "GET /classes/:id/grades": () => ({ data: current }),
        "POST /classes/:id/grades/:term/release": answer(REVIEW),
        "POST /classes/:id/grades/:term/finalize": answer(FINALIZED),
        "POST /classes/:id/grades/:term/reopen": answer({ ...REVIEW, reviewUntil: null }),
        ...routes,
    });
    render(<FinalGradesTab schoolClass={CLASS} questionsRead={NO_QUESTIONS} {...props} />);
    return server;
}

const press = (name, scope = screen) =>
    act(async () => {
        fireEvent.click(scope.getByRole("button", { name }));
    });
const open = async (name) => {
    fireEvent.click(await screen.findByRole("button", { name }));
    return screen.findByRole("alertdialog");
};

describe("FinalGradesTab", () => {
    it("says when a student deleted their account, without a name (T-JM-161)", async () => {
        renderTab(FINALIZED, {
            routes: {
                "GET /classes/:id/former-students": () => ({
                    data: { students: [], deletedAccounts: ["2026-11-22T17:00:00Z"] },
                }),
            },
        });
        expect(
            await screen.findByText("1 student deleted their account: Nov 23, 2026."),
        ).toBeTruthy();
    });

    it("doesn't move the grades on before every question is acknowledged", async () => {
        const server = renderTab({ ...ENTERING, unacknowledgedQuestions: 2 });
        fireEvent.click(await screen.findByRole("button", { name: "Release for review" }));
        expect(screen.getByText("Acknowledge 2 questions from your students first.")).toBeTruthy();
        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(server.callsTo("POST", "/classes/4/grades/prelim/release")).toHaveLength(0);
        await act(async () => {});
    });

    it.each([
        [1, "1 question has no reply yet. It will be closed."],
        [2, "2 questions have no reply yet. They will be closed."],
    ])("says what finalizing does to %i without a reply", async (unansweredQuestions, text) => {
        renderTab({ ...REVIEW, unansweredQuestions });
        const dialog = await open("Finalize grades");
        expect(within(dialog).getByText(text)).toBeTruthy();
    });

    it("warns about each task's missing scores before releasing, with an optional review date", async () => {
        const server = renderTab({
            ...ENTERING,
            missingScores: [
                { taskId: 9, title: "Quiz 1", term: "prelim", count: 1 },
                { taskId: 7, title: "Finals Exam", term: "prelim", count: 4 },
            ],
        });
        expect(await screen.findByText("Entering scores")).toBeTruthy();
        const missing = screen.getByRole("list", { name: "Missing scores" });
        expect(within(missing).getByText("Whole course · Finals Exam")).toBeTruthy();
        expect(within(missing).getByText("4 students have no score")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Finalize grades" })).toBeNull();

        const dialog = within(await open("Release for review"));
        expect(dialog.getByText("1 student has no score for Quiz 1.")).toBeTruthy();
        expect(dialog.getByText("4 students have no score for Finals Exam.")).toBeTruthy();
        expect(dialog.getByText("Release anyway?")).toBeTruthy();
        expect(
            dialog.getByText(
                "Your students will see their final grade instead of their expected grade, and their sandbox for this subject closes. You can still change scores, but you can't go back to entering scores.",
            ),
        ).toBeTruthy();
        fireEvent.change(dialog.getByLabelText("Review until (optional)"), {
            target: { value: "2026-11-20" },
        });
        await press("Release for review", dialog);

        expect(server.callsTo("POST", "/classes/4/grades/prelim/release")[0].body).toEqual({
            reviewUntil: "2026-11-20",
        });
        expect(await screen.findByText("Under review")).toBeTruthy();
        expect(screen.getByText("Nov 20, 2026")).toBeTruthy();
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("reminds of tasks in hidden terms, on the tab and before a release (T-JM-164)", async () => {
        const schoolClass = {
            ...CLASS,
            gradingPeriods: "whole-course",
            scoredTasks: { prelim: 1, midterm: 2, finals: 1 },
        };
        const server = renderTab(ENTERING, { schoolClass });
        expect(
            await screen.findByText("3 tasks with scores are hidden and don't count."),
        ).toBeTruthy();
        const dialog = within(await open("Release for review"));
        expect(dialog.getByText("3 tasks with scores are hidden and won't count.")).toBeTruthy();
        expect(dialog.getByText("Release anyway?")).toBeTruthy();
        await press("Release for review", dialog);
        expect(server.callsTo("POST", "/classes/4/grades/prelim/release")).toHaveLength(1);
    });

    it("releases without a date, and shows the API's message under a date it refused", async () => {
        const server = renderTab(ENTERING, {
            routes: {
                "POST /classes/:id/grades/:term/release": ({ body }) =>
                    body.reviewUntil
                        ? {
                              status: 422,
                              data: {
                                  errors: { reviewUntil: ["Choose today or a later date."] },
                              },
                          }
                        : { data: { ...REVIEW, reviewUntil: null } },
            },
        });
        const dialog = within(await open("Release for review"));
        expect(dialog.queryByText("Release anyway?")).toBeNull();
        const date = dialog.getByLabelText("Review until (optional)");
        fireEvent.change(date, { target: { value: "2026-11-01" } });
        await press("Release for review", dialog);
        expect(dialog.getByText("Choose today or a later date.")).toBeTruthy();

        fireEvent.change(date, { target: { value: "" } });
        await press("Release for review", dialog);
        expect(server.callsTo("POST", "/classes/4/grades/prelim/release")[1].body).toEqual({
            reviewUntil: null,
        });
    });

    it("finalizes after saying what it locks", async () => {
        const server = renderTab(REVIEW);
        const dialog = within(await open("Finalize grades"));
        expect(
            dialog.getByText(
                "This locks the final grades of CS301 BSCS-3A. Students see them as final.",
            ),
        ).toBeTruthy();
        await press("Finalize grades", dialog);

        expect(server.callsTo("POST", "/classes/4/grades/prelim/finalize")).toHaveLength(1);
        expect(await screen.findByText("Finalized")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Reopen grades" })).toBeTruthy();
    });

    it("says how many unsaved changes in the class record a move would leave out", async () => {
        renderTab(REVIEW, { unsavedCounts: { prelim: 2 } });
        const dialog = within(await open("Finalize grades"));
        expect(
            dialog.getByText(
                "The class record has 2 unsaved changes. Save them first if they should count.",
            ),
        ).toBeTruthy();
    });

    it("reopens only with a reason", async () => {
        const server = renderTab(FINALIZED);
        const dialog = within(await open("Reopen grades"));
        expect(
            dialog.getByText("The whole class sees the reason, so don't name a student."),
        ).toBeTruthy();
        expect(
            dialog.getByText(
                "They go back under review: you can change scores again, and your students see that their grades aren't final any more. Finalize them again when you're done.",
            ),
        ).toBeTruthy();
        // A screen reader hears both notes with the field, and the error too.
        const describedBy = () =>
            dialog
                .getByLabelText("Reason")
                .getAttribute("aria-describedby")
                .split(" ")
                .map((id) => document.getElementById(id).textContent);
        const notes = [
            "Your students see it with the date. Up to 200 characters.",
            "The whole class sees the reason, so don't name a student.",
        ];
        expect(describedBy()).toEqual(notes);
        await press("Reopen grades", dialog);
        expect(describedBy()).toEqual([...notes, "Give the reason. Your students see it."]);
        expect(dialog.getByText("Give the reason. Your students see it.")).toBeTruthy();
        expect(server.callsTo("POST", "/classes/4/grades/prelim/reopen")).toHaveLength(0);

        fireEvent.change(dialog.getByLabelText("Reason"), {
            target: { value: "  Finals Exam was encoded wrong " },
        });
        await press("Reopen grades", dialog);
        expect(server.callsTo("POST", "/classes/4/grades/prelim/reopen")[0].body).toEqual({
            reason: "Finals Exam was encoded wrong",
        });
        expect(await screen.findByText("Under review")).toBeTruthy();
    });

    it("shows the grades as they are now when another tab moved them first", async () => {
        const moved = "This class's grades have already moved on.";
        let grades = REVIEW;
        renderTab(REVIEW, {
            routes: {
                "GET /classes/:id/grades": () => ({ data: grades }),
                "POST /classes/:id/grades/:term/finalize": () => {
                    grades = FINALIZED;
                    return { status: 409, data: { message: moved } };
                },
            },
        });
        const dialog = within(await open("Finalize grades"));
        await press("Finalize grades", dialog);

        expect(await screen.findByText("Finalized")).toBeTruthy();
        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(screen.getByText(moved)).toBeTruthy();
    });

    it("lists every move with who made it, when and why", async () => {
        renderTab({
            ...REVIEW,
            history: [
                {
                    from: "finalized",
                    to: "under_review",
                    reason: "Finals Exam was encoded wrong",
                    changedBy: null,
                    changedAt: "2026-11-22T02:00:00.000000Z",
                },
                RELEASED,
            ],
        });
        const items = within(await screen.findByRole("list", { name: "History" })).getAllByRole(
            "listitem",
        );
        expect(items[0].textContent).toContain("Finalized → Under review");
        expect(items[0].textContent).toContain("a former account");
        expect(items[0].textContent).toContain("Finals Exam was encoded wrong");
        expect(items[1].textContent).toContain("Entering scores → Under review");
        expect(items[1].textContent).toContain("Prof. Reyes");
        expect(items[1].textContent).toContain("Nov 10, 2026");
    });
});

// A term as the API's `terms` gives it.
const term = (key, status, extra = {}) => ({
    term: key,
    status,
    releasedAt: status === "entering" ? null : "2026-11-10T02:00:00.000000Z",
    reviewUntil: null,
    finalizedAt: status === "finalized" ? "2026-11-21T02:00:00.000000Z" : null,
    missingScores: [],
    hasScores: true,
    unacknowledgedQuestions: 0,
    unansweredQuestions: 0,
    ...extra,
});
const gradesOf = (...terms) => ({ ...ENTERING, terms });
const QUIZ_4 = { taskId: 4, title: "Quiz 4", term: "midterm", count: 2 };
// Prelim finalized, Midterm under review and Finals still being entered.
const MIXED = gradesOf(
    term("prelim", "finalized"),
    term("midterm", "under_review", { reviewUntil: "2026-11-20", missingScores: [QUIZ_4] }),
    term("finals", "entering", { hasScores: false }),
);

// The tab of a class with three periods. Each move answers the grades with that
// term moved, as the API does.
function renderTerms(grades = MIXED, { routes = {}, ...props } = {}) {
    let current = grades;
    const moveTo =
        (status) =>
        ({ params }) => {
            current = {
                ...current,
                terms: current.terms.map((each) =>
                    each.term === params.term ? term(each.term, status) : each,
                ),
            };
            return { data: current };
        };
    return renderTab(grades, {
        schoolClass: THREE_PERIODS,
        routes: {
            "GET /classes/:id/grades": () => ({ data: current }),
            "POST /classes/:id/grades/:term/release": moveTo("under_review"),
            "POST /classes/:id/grades/:term/finalize": moveTo("finalized"),
            "POST /classes/:id/grades/:term/reopen": moveTo("under_review"),
            ...routes,
        },
        ...props,
    });
}

// A card, by its heading.
const card = async (name) =>
    within((await screen.findByRole("heading", { level: 2, name })).closest('[data-slot="card"]'));

describe("FinalGradesTab with more than one period (T-JM-211)", () => {
    it("has a card for each term with its status, dates, missing scores and one button", async () => {
        renderTerms();
        const overall = await card("Final grades");
        expect(
            overall.getByText(
                "The final grade is the average of these terms. It's final once every term is.",
            ),
        ).toBeTruthy();
        expect(overall.getByText("Entering scores")).toBeTruthy();
        expect(overall.queryByRole("button")).toBeNull();

        const prelim = await card("Prelim");
        expect(prelim.getByText("Finalized")).toBeTruthy();
        expect(prelim.getByText("Finalized on")).toBeTruthy();
        expect(
            prelim.getByText("Every student has an official score for every task."),
        ).toBeTruthy();
        expect(prelim.getAllByRole("button")).toHaveLength(1);
        expect(prelim.getByRole("button", { name: "Reopen Prelim" })).toBeTruthy();

        const midterm = await card("Midterm");
        expect(midterm.getByText("Under review")).toBeTruthy();
        expect(midterm.getByText("Released")).toBeTruthy();
        expect(midterm.getByText("Nov 20, 2026")).toBeTruthy();
        const missing = midterm.getByRole("list", { name: "Missing scores in Midterm" });
        expect(missing.textContent).toBe("Quiz 4: 2 students have no score");
        expect(midterm.getByRole("button", { name: "Finalize Midterm" })).toBeTruthy();

        const finals = await card("Finals");
        expect(finals.getByText("Entering scores")).toBeTruthy();
        expect(finals.getByText("No official scores yet.")).toBeTruthy();
        expect(finals.queryByRole("list")).toBeNull();
        expect(finals.getByRole("button", { name: "Release Finals for review" })).toBeTruthy();
        expect(screen.queryByRole("heading", { name: "Missing scores" })).toBeNull();
    });

    it("says the grades couldn't be loaded when the answer has no terms, and reads again", async () => {
        // An API that is still deploying, or an answer kept from before it.
        let grades = ENTERING;
        const server = renderTerms(MIXED, {
            routes: { "GET /classes/:id/grades": () => ({ data: grades }) },
        });
        expect(await screen.findByText("The final grades couldn't be loaded")).toBeTruthy();
        const reads = server.callsTo("GET", "/classes/4/grades").length;

        grades = MIXED;
        await press("Try again");
        expect(server.callsTo("GET", "/classes/4/grades")).toHaveLength(reads + 1);
        expect(await screen.findByRole("button", { name: "Finalize Midterm" })).toBeTruthy();
        expect(screen.queryByText("The final grades couldn't be loaded")).toBeNull();
    });

    it("puts a term's button and its message above the missing scores", async () => {
        renderTerms();
        const midterm = await card("Midterm");
        const button = midterm.getByRole("button", { name: "Finalize Midterm" });
        const list = midterm.getByRole("list", { name: "Missing scores in Midterm" });
        const after = Node.DOCUMENT_POSITION_FOLLOWING;
        expect(button.compareDocumentPosition(midterm.getByRole("status")) & after).toBeTruthy();
        expect(midterm.getByRole("status").compareDocumentPosition(list) & after).toBeTruthy();
    });

    it("says a class with no students has none, and shows no term's missing scores", async () => {
        renderTerms(MIXED, { schoolClass: { ...THREE_PERIODS, studentCount: 0 } });
        expect(
            (await card("Final grades")).getByText("This class has no students yet."),
        ).toBeTruthy();
        expect(screen.queryByText("No official scores yet.")).toBeNull();
        expect(screen.queryByRole("list", { name: /Missing scores/ })).toBeNull();
    });

    it("warns that a term with no official score won't count, instead of naming every task", async () => {
        const server = renderTerms(
            gradesOf(
                term("prelim", "finalized"),
                term("midterm", "under_review"),
                term("finals", "entering", {
                    hasScores: false,
                    missingScores: [{ taskId: 8, title: "Final Exam", term: "finals", count: 5 }],
                }),
            ),
        );
        const dialog = within(await open("Release Finals for review"));
        expect(dialog.getByRole("heading", { name: "Release Finals for review?" })).toBeTruthy();
        expect(
            dialog.getByText(
                "Your students will see their official Finals grade instead of their expected one, and their sandbox for Finals closes. You can still change scores, but you can't go back to entering scores.",
            ),
        ).toBeTruthy();
        expect(
            dialog.getByText(
                "Finals has no official scores, so it won't count in the final grade.",
            ),
        ).toBeTruthy();
        expect(dialog.getByText("Release anyway?")).toBeTruthy();
        expect(dialog.queryByText(/for Final Exam/)).toBeNull();

        await press("Release Finals for review", dialog);
        expect(server.callsTo("POST", "/classes/4/grades/finals/release")).toHaveLength(1);
        const finals = await card("Finals");
        expect(finals.getByRole("status").textContent).toBe("Finals is now under review.");
    });

    // A rule that counts an empty task as 0 gives the term a grade with nothing
    // entered, so "won't count" would be false.
    const ZERO = { ...THREE_PERIODS, rule: { settings: { emptyTasks: "zero" } } };
    const unscored = (missingScores) =>
        gradesOf(
            term("prelim", "finalized"),
            term("midterm", "finalized"),
            term("finals", "entering", { hasScores: false, missingScores }),
        );

    it("names a term's unscored tasks when the rule counts them as zero", async () => {
        renderTerms(unscored([{ taskId: 8, title: "Final Exam", term: "finals", count: 5 }]), {
            schoolClass: ZERO,
        });
        const dialog = within(await open("Release Finals for review"));
        expect(dialog.getByText("5 students have no score for Final Exam.")).toBeTruthy();
        expect(dialog.getByText("Release anyway?")).toBeTruthy();
        expect(dialog.queryByText(/won't count in the final grade/)).toBeNull();
    });

    it("still says an empty term won't count when a zero rule has no task in it", async () => {
        renderTerms(unscored([]), { schoolClass: ZERO });
        const dialog = within(await open("Release Finals for review"));
        expect(
            dialog.getByText(
                "Finals has no official scores, so it won't count in the final grade.",
            ),
        ).toBeTruthy();
    });

    it("names the term's missing scores when some are entered", async () => {
        renderTerms(
            gradesOf(
                term("prelim", "entering", {
                    missingScores: [{ taskId: 1, title: "Quiz 1", term: "prelim", count: 1 }],
                }),
                term("midterm", "entering"),
                term("finals", "entering"),
            ),
        );
        const dialog = within(await open("Release Prelim for review"));
        expect(dialog.getByText("1 student has no score for Quiz 1.")).toBeTruthy();
        expect(dialog.queryByText(/won't count in the final grade/)).toBeNull();
    });

    it("finalizes a term, and says the final grade is final too only on the last one", async () => {
        const server = renderTerms(
            gradesOf(
                term("prelim", "under_review", { unansweredQuestions: 1 }),
                term("midterm", "under_review"),
                term("finals", "finalized"),
            ),
        );
        let dialog = within(await open("Finalize Midterm"));
        expect(dialog.getByRole("heading", { name: "Finalize Midterm?" })).toBeTruthy();
        expect(
            dialog.getByText(
                "This locks the Midterm grades of CS301 BSCS-3A. Students see them as final.",
            ),
        ).toBeTruthy();
        // Prelim's question isn't Midterm's.
        expect(dialog.queryByText(/no reply yet/)).toBeNull();
        await press("Finalize Midterm", dialog);
        expect(server.callsTo("POST", "/classes/4/grades/midterm/finalize")).toHaveLength(1);
        expect((await card("Midterm")).getByRole("status").textContent).toBe(
            "Midterm is now finalized.",
        );

        dialog = within(await open("Finalize Prelim"));
        expect(
            dialog.getByText(
                "This locks the Prelim grades of CS301 BSCS-3A. Students see them as final. Every term is then final, so the final grade is too.",
            ),
        ).toBeTruthy();
        expect(dialog.getByText("1 question has no reply yet. It will be closed.")).toBeTruthy();
        // Opening another card's dialog clears the message of the last move.
        expect(screen.queryByText("Midterm is now finalized.")).toBeNull();
    });

    it("reopens one term, with the reason", async () => {
        const server = renderTerms();
        const dialog = within(await open("Reopen Prelim"));
        expect(dialog.getByRole("heading", { name: "Reopen Prelim?" })).toBeTruthy();
        expect(
            dialog.getByText(
                "Its grades go back under review: you can change scores again, and your students see that their grades aren't final any more. Finalize them again when you're done.",
            ),
        ).toBeTruthy();
        expect(
            dialog.getByText("The whole class sees the reason, so don't name a student."),
        ).toBeTruthy();
        fireEvent.change(dialog.getByLabelText("Reason"), { target: { value: "Wrong key" } });
        await press("Reopen Prelim", dialog);

        expect(server.callsTo("POST", "/classes/4/grades/prelim/reopen")[0].body).toEqual({
            reason: "Wrong key",
        });
        expect((await card("Prelim")).getByRole("status").textContent).toBe(
            "Prelim is now under review.",
        );
    });

    it("counts only the term's unsaved changes, and names the term", async () => {
        renderTerms(MIXED, { unsavedCounts: { prelim: 4, midterm: 2 } });
        const dialog = within(await open("Finalize Midterm"));
        expect(
            dialog.getByText(
                "The class record has 2 unsaved changes in Midterm. Save them first if they should count.",
            ),
        ).toBeTruthy();
        await press("Not yet", dialog);

        const release = within(await open("Release Finals for review"));
        expect(release.queryByText(/unsaved change/)).toBeNull();
    });

    it("waits only for the questions of the term that moves", async () => {
        renderTerms(
            gradesOf(
                term("prelim", "finalized"),
                term("midterm", "under_review", { unacknowledgedQuestions: 1 }),
                term("finals", "entering"),
            ),
        );
        fireEvent.click(await screen.findByRole("button", { name: "Finalize Midterm" }));
        expect((await card("Midterm")).getByRole("status").textContent).toBe(
            "Acknowledge 1 question from your students first.",
        );
        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(await open("Release Finals for review")).toBeTruthy();
    });

    it("shows the terms as they are now when another tab moved them first", async () => {
        const moved = "This class's grades have already moved on.";
        let grades = MIXED;
        renderTerms(MIXED, {
            routes: {
                "GET /classes/:id/grades": () => ({ data: grades }),
                "POST /classes/:id/grades/:term/finalize": () => {
                    grades = gradesOf(
                        term("prelim", "finalized"),
                        term("midterm", "finalized"),
                        term("finals", "entering"),
                    );
                    return { status: 409, data: { message: moved } };
                },
            },
        });
        const dialog = within(await open("Finalize Midterm"));
        await press("Finalize Midterm", dialog);

        expect(await screen.findByRole("button", { name: "Reopen Midterm" })).toBeTruthy();
        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect((await card("Midterm")).getByRole("status").textContent).toBe(moved);
    });

    it("names each move's term in the history, and none for a move of the whole class", async () => {
        renderTerms({
            ...MIXED,
            history: [
                { ...RELEASED, term: "midterm" },
                { ...RELEASED, term: null },
            ],
        });
        const items = within(await screen.findByRole("list", { name: "History" })).getAllByRole(
            "listitem",
        );
        expect(items[0].textContent).toContain("Midterm: Entering scores → Under review");
        expect(items[1].textContent).toMatch(/^Entering scores → Under review/);
    });

    it("names a hidden term's moves in a one-period class, and not its one term's", async () => {
        renderTab({
            ...REVIEW,
            history: [
                { ...RELEASED, term: "midterm" },
                { ...RELEASED, term: "finals" },
                { ...RELEASED, term: "prelim" },
                { ...RELEASED, term: null },
            ],
        });
        const items = within(await screen.findByRole("list", { name: "History" })).getAllByRole(
            "listitem",
        );
        expect(items[0].textContent).toMatch(/^Midterm: Entering scores → Under review/);
        expect(items[1].textContent).toMatch(/^Finals: Entering scores → Under review/);
        expect(items[2].textContent).toMatch(/^Entering scores → Under review/);
        expect(items[3].textContent).toMatch(/^Entering scores → Under review/);
    });

    it.each([
        [1, "Its term's grades can move on once you've read it."],
        [2, "Each term's grades can move on once you've read its questions."],
    ])("says what %i question waiting holds up", async (count, text) => {
        const data = Array.from({ length: count }, (_, index) => ({
            id: index + 1,
            taskId: 4,
            enrolmentId: 10,
            studentName: "Ana Cruz",
            status: "sent",
            createdAt: "2026-11-10T02:00:00.000000Z",
            files: [],
        }));
        renderTerms(MIXED, {
            schoolClass: { ...THREE_PERIODS, tasks: [{ id: 4, term: "midterm", title: "Quiz 4" }] },
            questionsRead: { ...NO_QUESTIONS, data },
        });
        expect(await screen.findByText(new RegExp(text))).toBeTruthy();
    });
});
