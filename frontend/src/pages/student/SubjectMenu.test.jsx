// @vitest-environment jsdom
// My Subjects opens its add-subject form when another screen's "Add subject"
// links here with ?add=subject (F23, T-JM-20).
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { makeApiEnrolments, studentRoutes } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { RequireStudent } from "@/app/RequireStudent";
import { SubjectMenu } from "./SubjectMenu";

setupBrowserTests();

function ShowSearch() {
    return <p data-testid="search">{useLocation().search}</p>;
}

function renderPage(url, routes = studentRoutes()) {
    fakeApi(routes);
    return render(
        <MemoryRouter initialEntries={[url]}>
            <Routes>
                <Route
                    path="/student/subject"
                    element={
                        <RequireStudent>
                            <SubjectMenu />
                            <ShowSearch />
                        </RequireStudent>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );
}

describe("SubjectMenu", () => {
    it("opens the form with focus in it, then drops the query", () => {
        renderPage("/student/subject?add=subject");

        expect(screen.getByText("New Subject Request")).toBeTruthy();
        expect(document.activeElement).toBe(screen.getByLabelText("Subject code"));
        expect(screen.getByTestId("search").textContent).toBe("");
    });

    it("fills in the student's section once the profile arrives", async () => {
        renderPage("/student/subject?add=subject");

        await waitFor(() =>
            expect(screen.getByLabelText("Program / section").value).toBe("BSIT-2A"),
        );
    });

    it("keeps the form closed on a plain visit", async () => {
        renderPage("/student/subject");

        await screen.findByRole("link", { name: "Open IT101" });
        expect(screen.queryByText("New Subject Request")).toBeNull();
    });

    it("offers this academic year's semesters, only the current one enabled", async () => {
        renderPage("/student/subject");

        const current = await screen.findByRole("option", { name: "First Semester · 2026–2027" });
        expect(current.disabled).toBe(false);
        expect(screen.getByRole("option", { name: "Second Semester · 2026–2027" }).disabled).toBe(
            true,
        );
        expect(screen.getByRole("option", { name: "Summer · 2026–2027" }).disabled).toBe(true);
    });

    it("marks only the subjects the student added themselves", async () => {
        const [enrolment] = makeApiEnrolments();
        const own = {
            ...enrolment,
            id: 102,
            class: { ...enrolment.class, subjectCode: "IT102", isProfessorsClass: false },
        };
        const taught = { ...enrolment, class: { ...enrolment.class, isProfessorsClass: true } };
        renderPage("/student/subject", studentRoutes({ enrolments: [taught, own] }));

        const link = await screen.findByRole("link", { name: "Open IT102" });
        expect(within(link.closest("tr")).getByText("Your own subject")).toBeTruthy();
        expect(screen.getAllByText("Your own subject")).toHaveLength(1);
    });
});
