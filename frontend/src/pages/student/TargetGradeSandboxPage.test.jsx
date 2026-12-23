// @vitest-environment jsdom
// The sandbox page through the API: the subject from GET /api/enrolments/{id},
// its loading and couldn't-load states, and "Sandbox unavailable" for a 404.
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { NETWORK_ERROR, fakeApi } from "@/test/api";
import { makeApiEnrolments, studentRoutes, withGradeStatus } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { RequireStudent } from "@/app/RequireStudent";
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
