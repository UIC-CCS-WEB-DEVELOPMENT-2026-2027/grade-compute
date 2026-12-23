// @vitest-environment jsdom
// My Subjects opens its add-subject form when another screen's "Add subject"
// links here with ?add=subject (F23, T-JM-20).
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

    describe("semesters (F27, T-JM-121)", () => {
        const PAST = { semester: "second", academicYear: "2025-2026" };

        // IT101 this semester, IT050 in the last one; joining adds IT050's class.
        function semesterRoutes(semesters = [PAST]) {
            const [current] = makeApiEnrolments();
            const past = {
                ...current,
                id: 50,
                canEdit: false,
                class: { ...current.class, ...PAST, subjectCode: "IT050" },
            };
            return {
                ...studentRoutes(),
                "GET /enrolments": ({ query }) => ({
                    data: query.academicYear === PAST.academicYear ? [past] : [current],
                }),
                "GET /enrolments/semesters": () => ({
                    data: [
                        { semester: "first", academicYear: "2026-2027", isCurrent: true },
                        ...semesters.map((semester) => ({ ...semester, isCurrent: false })),
                    ],
                }),
            };
        }
        const picker = () => screen.findByLabelText("View subjects by semester");

        it("lists the current semester, then the student's others", async () => {
            renderPage("/student/subject", semesterRoutes());
            const select = await picker();
            await waitFor(() =>
                expect(
                    within(select)
                        .getAllByRole("option")
                        .map((o) => o.textContent),
                ).toEqual(["First Semester · 2026–2027", "Second Semester · 2025–2026"]),
            );
            within(select)
                .getAllByRole("option")
                .forEach((option) => expect(option.disabled).toBe(false));
        });

        it("opens a past semester, with nothing to add there", async () => {
            renderPage("/student/subject", semesterRoutes());
            await screen.findByRole("option", { name: "Second Semester · 2025–2026" });
            fireEvent.change(await picker(), { target: { value: "second-2025-2026" } });

            expect(await screen.findByRole("link", { name: "Open IT050" })).toBeTruthy();
            expect(screen.getByText("Your subjects for Second Semester, 2025–2026.")).toBeTruthy();
            expect(screen.queryByRole("button", { name: "+ Add subject" })).toBeNull();
            expect(screen.getByTestId("search").textContent).toBe("?semester=second-2025-2026");

            fireEvent.change(await picker(), { target: { value: "first-2026-2027" } });
            expect(await screen.findByRole("link", { name: "Open IT101" })).toBeTruthy();
            expect(screen.getByRole("button", { name: "+ Add subject" })).toBeTruthy();
            expect(screen.getByTestId("search").textContent).toBe("");
        });

        it("opens a past semester from its address", async () => {
            renderPage("/student/subject?semester=second-2025-2026", semesterRoutes());
            expect(await screen.findByRole("link", { name: "Open IT050" })).toBeTruthy();
            await waitFor(async () => expect((await picker()).value).toBe("second-2025-2026"));
        });

        it("shows the current semester for one the student has nothing in", async () => {
            renderPage("/student/subject?semester=summer-2020-2021", semesterRoutes());
            expect(await screen.findByRole("link", { name: "Open IT101" })).toBeTruthy();
            await waitFor(async () => expect((await picker()).value).toBe("first-2026-2027"));
        });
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
