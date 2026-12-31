// @vitest-environment jsdom
// The Privacy Notice's page (F31, T-JM-128), open to everyone.
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { Privacy } from "./Privacy";

setupBrowserTests();

const renderPage = () =>
    render(
        <MemoryRouter>
            <Privacy />
        </MemoryRouter>,
    );

describe("/privacy", () => {
    it("shows the whole notice to someone who isn't signed in", async () => {
        fakeApi({ "GET /user": () => ({ status: 401, data: {} }) });
        await loadSession({ force: true });
        renderPage();
        expect(screen.getByRole("heading", { level: 1, name: "Privacy Notice" })).toBeTruthy();
        expect(screen.getByRole("heading", { name: "What we keep" })).toBeTruthy();
        const back = screen.getByRole("link", { name: "Go to the login page" });
        expect(back.getAttribute("href")).toBe("/");
    });

    it("leads a signed-in user back to their own pages", async () => {
        fakeApi({ "GET /user": () => ({ data: { ...TEST_STUDENT, role: "parent" } }) });
        await loadSession({ force: true });
        renderPage();
        const back = screen.getByRole("link", { name: "Back to CompUGrade" });
        expect(back.getAttribute("href")).toBe("/parent");
    });
});
