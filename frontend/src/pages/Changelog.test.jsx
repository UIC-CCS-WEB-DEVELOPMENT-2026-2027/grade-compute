// @vitest-environment jsdom
// The "What's new" page (T-JM-93): every version newest first, the newest one's
// changes open and the older ones' folded, open without signing in, with one
// way back. The footer and the login page link to it.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "@/app/App";
import { PageFooter } from "@/components/layout/PageFooter";
import { LoginRegister } from "@/pages/auth/LoginRegister";
import { RELEASES } from "@/features/changelog/releases";
import { signOut } from "@/services/auth";
import { setupBrowserTests } from "@/test/browser.js";
import { Changelog } from "./Changelog";

setupBrowserTests();

function renderPage() {
    return render(
        <MemoryRouter>
            <Changelog />
        </MemoryRouter>,
    );
}

describe("Changelog", () => {
    it("lists every version newest first, with its date and summary", () => {
        renderPage();

        expect(
            screen.getByRole("heading", { level: 1, name: "What's new in CompUGrade" }),
        ).toBeTruthy();
        const versions = within(screen.getByRole("list", { name: "Versions" }))
            .getAllByRole("heading", { level: 2 })
            .map((heading) => heading.textContent);
        expect(versions).toEqual(RELEASES.map((release) => `Version ${release.version}`));
        expect(screen.getAllByText("Latest")).toHaveLength(1);
        expect(screen.getByText(RELEASES[0].summary)).toBeTruthy();
        expect(screen.getByText("December 3, 2026")).toBeTruthy();
    });

    it("shows the newest version's changes and folds the older ones", () => {
        renderPage();

        const [newest, older] = screen.getAllByRole("button", { name: "What changed" });
        expect(newest.getAttribute("aria-expanded")).toBe("true");
        expect(older.getAttribute("aria-expanded")).toBe("false");
        expect(screen.getByText(RELEASES[0].changes[0][1][0])).toBeTruthy();
        expect(screen.queryByText(RELEASES[1].changes[0][1][0])).toBeNull();

        fireEvent.click(older);
        expect(screen.getByText(RELEASES[1].changes[0][1][0])).toBeTruthy();
    });

    it("sends a signed-in user back to their landing page", () => {
        renderPage();

        expect(screen.getByRole("link", { name: "Back to CompUGrade" }).getAttribute("href")).toBe(
            "/student/dashboard",
        );
    });

    it("opens without signing in, with the way to the login page", async () => {
        await signOut();
        window.history.pushState({}, "", "/changelog");
        render(<App />);

        expect(
            await screen.findByRole("heading", { level: 1, name: "What's new in CompUGrade" }),
        ).toBeTruthy();
        expect(
            screen.getByRole("link", { name: "Go to the login page" }).getAttribute("href"),
        ).toBe("/");
        expect(window.location.pathname).toBe("/changelog");
        window.history.pushState({}, "", "/");
    });

    it.each([
        ["the page footer", <PageFooter key="footer" />],
        ["the login page", <LoginRegister key="login" />],
    ])("is linked from %s", (_, element) => {
        render(<MemoryRouter>{element}</MemoryRouter>);

        expect(screen.getByRole("link", { name: "What's new" }).getAttribute("href")).toBe(
            "/changelog",
        );
    });
});

describe("RELEASES", () => {
    it("has unique versions, newest first, each with a summary and changes", () => {
        const versions = RELEASES.map((release) => release.version);
        expect(new Set(versions).size).toBe(versions.length);
        const dates = RELEASES.map((release) => release.date);
        expect([...dates].sort().reverse()).toEqual(dates);
        for (const release of RELEASES) {
            expect(release.summary).toBeTruthy();
            expect(release.changes.length).toBeGreaterThan(0);
        }
    });
});
