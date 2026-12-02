// @vitest-environment jsdom
// The "Not found" page (F24, T-JM-21): an unknown address shows it instead of
// the login page, with one way back: the signed-in user's landing page
// (T-JM-62), or the login page.
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "@/app/App";
import { loadSession, signOut } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { NotFound } from "./NotFound";

setupBrowserTests();

function renderPage(props) {
    return render(
        <MemoryRouter>
            <NotFound {...props} />
        </MemoryRouter>,
    );
}

describe("NotFound", () => {
    it("sends a signed-in student back to the Dashboard", () => {
        renderPage();

        expect(
            screen.getByRole("heading", { level: 1, name: "This page doesn't exist" }),
        ).toBeTruthy();
        expect(screen.getByText("The link may be wrong, or the page has moved.")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Go to the Dashboard" }).getAttribute("href")).toBe(
            "/student/dashboard",
        );
    });

    it.each([
        ["professor", "Go to Classes", "/professor/classes"],
        ["admin", "Go to the Overview", "/admin"],
        ["parent", "Go to Students", "/parent"],
    ])("sends a signed-in %s back to their own landing page", async (role, label, href) => {
        fakeApi({ "GET /user": () => ({ data: { ...TEST_STUDENT, role } }) });
        await loadSession({ force: true });
        renderPage();

        expect(screen.getByRole("link", { name: label }).getAttribute("href")).toBe(href);
    });

    it("sends a visitor who isn't signed in to the login page", async () => {
        await signOut();
        renderPage();

        expect(
            screen.getByRole("link", { name: "Go to the login page" }).getAttribute("href"),
        ).toBe("/");
    });

    it("takes its own words for a record that doesn't exist (the API's 404)", () => {
        renderPage({
            title: "This doesn't exist any more",
            description: "It may have been deleted, or it belongs to another account.",
        });

        expect(
            screen.getByRole("heading", { level: 1, name: "This doesn't exist any more" }),
        ).toBeTruthy();
    });

    it("is what the app shows for an unknown address", async () => {
        window.history.pushState({}, "", "/student/subjcts");
        render(<App />);

        expect(
            await screen.findByRole("heading", { name: "This page doesn't exist" }),
        ).toBeTruthy();
        expect(window.location.pathname).toBe("/student/subjcts");
        window.history.pushState({}, "", "/");
    });
});
