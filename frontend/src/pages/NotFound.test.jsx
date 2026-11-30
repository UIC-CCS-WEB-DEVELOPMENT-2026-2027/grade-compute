// @vitest-environment jsdom
// The "Not found" page (F24, T-JM-21): an unknown address shows it instead of
// the login page, with one way back that depends on whether a student is
// signed in.
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "@/app/App";
import { signOut } from "@/services/auth";
import { seedBrowser, setupBrowserTests } from "@/test/browser.js";
import { makeSeedDb } from "@/test/fixtures.js";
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
        seedBrowser(makeSeedDb());
        renderPage();

        expect(
            screen.getByRole("heading", { level: 1, name: "This page doesn't exist" }),
        ).toBeTruthy();
        expect(screen.getByText("The link may be wrong, or the page has moved.")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Go to the Dashboard" }).getAttribute("href")).toBe(
            "/student/dashboard",
        );
    });

    it("sends a visitor who isn't signed in to the login page", async () => {
        seedBrowser(makeSeedDb(), null);
        await signOut();
        renderPage();

        expect(
            screen.getByRole("link", { name: "Go to the login page" }).getAttribute("href"),
        ).toBe("/");
    });

    it("takes its own words for a record that doesn't exist (the API's 404)", () => {
        seedBrowser(makeSeedDb());
        renderPage({
            title: "This doesn't exist any more",
            description: "It may have been deleted, or it belongs to another account.",
        });

        expect(
            screen.getByRole("heading", { level: 1, name: "This doesn't exist any more" }),
        ).toBeTruthy();
    });

    it("is what the app shows for an unknown address", async () => {
        seedBrowser(makeSeedDb());
        window.history.pushState({}, "", "/student/subjcts");
        render(<App />);

        expect(
            await screen.findByRole("heading", { name: "This page doesn't exist" }),
        ).toBeTruthy();
        expect(window.location.pathname).toBe("/student/subjcts");
        window.history.pushState({}, "", "/");
    });
});
