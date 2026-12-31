// @vitest-environment jsdom
// A class's Final grades tab (spec/roles/professor.md §15, T-JM-120): where
// the grades are, the scores still missing, the one next action with its
// confirmation, a move refused because another tab made it, and the history.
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
    gradingPeriods: "prelim-midterm-finals",
    studentCount: 5,
};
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
        "POST /classes/:id/grades/release": answer(REVIEW),
        "POST /classes/:id/grades/finalize": answer(FINALIZED),
        "POST /classes/:id/grades/reopen": answer({ ...REVIEW, reviewUntil: null }),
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
        expect(server.callsTo("POST", "/classes/4/grades/release")).toHaveLength(0);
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
                { taskId: 7, title: "Finals Exam", term: "finals", count: 4 },
            ],
        });
        expect(await screen.findByText("Entering scores")).toBeTruthy();
        const missing = screen.getByRole("list", { name: "Missing scores" });
        expect(within(missing).getByText("Finals · Finals Exam")).toBeTruthy();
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

        expect(server.callsTo("POST", "/classes/4/grades/release")[0].body).toEqual({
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
        expect(server.callsTo("POST", "/classes/4/grades/release")).toHaveLength(1);
    });

    it("releases without a date, and shows the API's message under a date it refused", async () => {
        const server = renderTab(ENTERING, {
            routes: {
                "POST /classes/:id/grades/release": ({ body }) =>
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
        expect(server.callsTo("POST", "/classes/4/grades/release")[1].body).toEqual({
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

        expect(server.callsTo("POST", "/classes/4/grades/finalize")).toHaveLength(1);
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
        await press("Reopen grades", dialog);
        expect(dialog.getByText("Give the reason. Your students see it.")).toBeTruthy();
        expect(server.callsTo("POST", "/classes/4/grades/reopen")).toHaveLength(0);

        fireEvent.change(dialog.getByLabelText("Reason"), {
            target: { value: "  Finals Exam was encoded wrong " },
        });
        await press("Reopen grades", dialog);
        expect(server.callsTo("POST", "/classes/4/grades/reopen")[0].body).toEqual({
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
                "POST /classes/:id/grades/finalize": () => {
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
