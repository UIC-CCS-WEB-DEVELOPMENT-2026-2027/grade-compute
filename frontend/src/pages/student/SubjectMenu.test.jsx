// @vitest-environment jsdom
// My Subjects opens its add-subject form when another screen's "Add subject"
// links here with ?add=subject (F23, T-JM-20).
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { seedBrowser, setupBrowserTests } from "@/test/browser.js";
import { makeSeedDb } from "@/test/fixtures.js";
import { RequireStudent } from "@/app/RequireStudent";
import { SubjectMenu } from "./SubjectMenu";

setupBrowserTests();

function ShowSearch() {
    return <p data-testid="search">{useLocation().search}</p>;
}

function renderPage(url) {
    seedBrowser(makeSeedDb());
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

    it("keeps the form closed on a plain visit", () => {
        renderPage("/student/subject");

        expect(screen.queryByText("New Subject Request")).toBeNull();
    });
});
