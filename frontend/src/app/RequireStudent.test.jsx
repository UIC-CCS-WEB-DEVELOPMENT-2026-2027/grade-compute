// @vitest-environment jsdom
// The route guard: a skeleton while the API is asked, the page for a signed-in
// student, and the login page (with the way back) for anyone else.
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { loadSession } from "@/services/auth";
import { NETWORK_ERROR, TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { RequireStudent } from "./RequireStudent";

setupBrowserTests();

function LoginProbe() {
    const location = useLocation();
    return <p>Login page, back to {location.state?.from}</p>;
}

function renderGuard(path = "/student/subject/3?term=midterm") {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/" element={<LoginProbe />} />
                <Route
                    path="/student/*"
                    element={
                        <RequireStudent>
                            <p>Student page</p>
                        </RequireStudent>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );
}

describe("RequireStudent", () => {
    it("shows the page to a signed-in student", () => {
        renderGuard();
        expect(screen.getByText("Student page")).toBeTruthy();
    });

    it("sends anyone else to sign in, keeping the path and the query", async () => {
        fakeApi({ "GET /user": () => ({ status: 401, data: {} }) });
        await loadSession({ force: true });
        renderGuard();
        expect(
            screen.getByText("Login page, back to /student/subject/3?term=midterm"),
        ).toBeTruthy();
    });

    it("doesn't let another role in", async () => {
        fakeApi({ "GET /user": () => ({ data: { ...TEST_STUDENT, role: "parent" } }) });
        await loadSession({ force: true });
        renderGuard();
        expect(screen.queryByText("Student page")).toBeNull();
    });

    it("shows the page's shape while the API is asked", () => {
        fakeApi({ "GET /user": () => new Promise(() => {}) });
        loadSession({ force: true });
        const { container } = renderGuard();
        expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
        expect(screen.queryByText("Student page")).toBeNull();
    });

    it("offers Try again when the API can't be reached", async () => {
        fakeApi({ "GET /user": () => NETWORK_ERROR });
        await loadSession({ force: true });
        renderGuard();
        expect(screen.getByText("Your account couldn't be loaded")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    });
});
