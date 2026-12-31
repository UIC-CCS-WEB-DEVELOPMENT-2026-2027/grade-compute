// @vitest-environment jsdom
// The sandbox page through the API: the subject from GET /api/enrolments/{id},
// its loading and couldn't-load states, and "Sandbox unavailable" for a 404.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import { makeApiEnrolments, studentRoutes, withGradeStatus } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { makeTask } from "@/test/fixtures.js";
import { RequireStudent } from "@/app/RequireStudent";
import { SubjectDetail } from "./SubjectDetail";
import { TargetGradeSandboxPage } from "./TargetGradeSandboxPage";

setupBrowserTests();

function renderPage(url = "/student/subject/101/sandbox?term=midterm", routes = {}) {
    fakeApi({
        ...studentRoutes(),
        "GET /enrolments/:id": ({ params }) =>
            params.id === "101"
                ? { data: makeApiEnrolments()[0] }
                : { status: 404, data: { message: "Not Found" } },
        ...routes,
    });
    render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route
                    path="/student/subject/:subjectId"
                    element={
                        <RequireStudent>
                            <SubjectDetail />
                        </RequireStudent>
                    }
                />
                <Route
                    path="/student/subject/:subjectId/sandbox"
                    element={
                        <RequireStudent>
                            <TargetGradeSandboxPage />
                        </RequireStudent>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );
}

describe("TargetGradeSandboxPage", () => {
    // Pressing the link takes the focus from the score box, which starts the
    // save, and opens the sandbox at the same moment (T-JM-186).
    it("counts a score typed just before it opened, in its first answer", async () => {
        let stored = makeApiEnrolments()[0];
        let finishSave;
        const saving = new Promise((resolve) => (finishSave = resolve));
        renderPage("/student/subject/101", {
            "GET /enrolments/:id": () => ({ data: stored }),
            "GET /enrolments/:id/score-changes": () => ({ data: [] }),
            "PUT /enrolments/:id/scores/:taskId": async ({ params, body }) => {
                await saving;
                stored = structuredClone(stored);
                const task = Object.values(stored.grades.prelim)
                    .flat()
                    .find((item) => String(item.id) === params.taskId);
                task.studentReportedScore = Number(body.studentReportedScore);
                return { data: task };
            },
        });
        const box = await screen.findByLabelText(/^Private score for TLA 1/);
        fireEvent.change(box, { target: { value: "80" } });
        // As in a browser, the save has started before the click arrives.
        await act(async () => fireEvent.blur(box));
        fireEvent.click(screen.getByText("Target grade sandbox", { selector: "a" }));

        expect(await screen.findByText("Loading the sandbox…")).toBeTruthy();
        expect(screen.queryByText(/left this term/)).toBeNull();

        finishSave();
        expect(await screen.findByText(/on each of your 1 task left this term/)).toBeTruthy();
    });

    it("plans the subject, with a way back to it on the same term", async () => {
        renderPage();
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "IT101 - Computer Systems Servicing",
            }),
        ).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe(
            "/student/subject/101?term=midterm",
        );
    });

    // As from the sidebar's picker, which has no term to give (F9, T-JM-188).
    it.each([
        ["", "Midterm"],
        ["?term=prelim", "Prelim"],
        ["?term=finals", "Finals"],
    ])("opens with %j on %s, when Midterm has the last score", async (query, term) => {
        const [enrolment] = makeApiEnrolments();
        enrolment.grades.midterm.AT = [makeTask("m1", 20, 15)];
        renderPage(`/student/subject/101/sandbox${query}`, {
            "GET /enrolments/:id": () => ({ data: enrolment }),
        });
        const terms = await screen.findByRole("group", { name: "Term" });
        expect(within(terms).getByRole("button", { pressed: true }).textContent).toBe(term);
        expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe(
            `/student/subject/101?term=${term.toLowerCase()}`,
        );
    });

    it("shows the page's shape while the subject loads", () => {
        renderPage(undefined, { "GET /enrolments/:id": () => new Promise(() => {}) });
        expect(screen.getByText("Loading the sandbox…")).toBeTruthy();
    });

    it("offers Try again when the subject couldn't be loaded", async () => {
        renderPage(undefined, { "GET /enrolments/:id": () => NETWORK_ERROR });
        expect(await screen.findByText("This sandbox couldn't be loaded")).toBeTruthy();
    });

    it("says the sandbox is unavailable for a subject that isn't the student's", async () => {
        renderPage("/student/subject/999/sandbox");
        expect(await screen.findByText("Sandbox unavailable")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to My Subjects" })).toBeTruthy();
    });

    it.each([
        ["under_review", {}, "Your professor has released its final grades."],
        ["finalized", {}, "The grades of this subject are finalized, so it can't be changed."],
        [
            "entering",
            { canEdit: false },
            "This semester has ended, so this subject can't be changed.",
        ],
    ])("is closed for a subject that is %s (F27)", async (status, extra, reason) => {
        const enrolment = withGradeStatus(makeApiEnrolments()[0], status, extra);
        renderPage(undefined, { "GET /enrolments/:id": () => ({ data: enrolment }) });

        expect(
            await screen.findByRole("heading", { name: "The sandbox is closed for this subject" }),
        ).toBeTruthy();
        expect(screen.getByText(reason)).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to IT101" }).getAttribute("href")).toBe(
            "/student/subject/101?term=midterm",
        );
        expect(screen.queryByRole("spinbutton")).toBeNull();
    });
});
