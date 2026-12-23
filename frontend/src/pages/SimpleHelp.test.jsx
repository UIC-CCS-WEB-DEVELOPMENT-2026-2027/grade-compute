// @vitest-environment jsdom
// Help in Simple view (F29): six short questions in place of the full page.
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { App } from "@/app/App";
import { SIMPLE_QUESTIONS } from "@/features/help/questions";
import { clearDisplayPreferences, setDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { loadSession } from "@/services/auth";
import { fakeApi, TEST_STUDENT } from "@/test/api";
import { studentRoutes } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";

setupBrowserTests();
afterEach(() => {
    clearDisplayPreferences();
    window.history.pushState({}, "", "/");
});

async function openAt(path, { role = "student" } = {}) {
    fakeApi({
        ...studentRoutes(),
        "GET /user": () => ({ data: { ...TEST_STUDENT, role } }),
        "GET /classes": () => ({ data: [] }),
    });
    await loadSession({ force: true });
    setDisplayPreferences({ view: "simple" });
    window.history.pushState({}, "", path);
    render(<App />);
}

it("shows the six questions, each opening to its answer", async () => {
    await openAt("/help");
    const [first] = SIMPLE_QUESTIONS;
    const button = await screen.findByRole("button", { name: first.question });
    for (const { question } of SIMPLE_QUESTIONS) {
        expect(screen.getByRole("button", { name: question })).toBeTruthy();
    }
    expect(SIMPLE_QUESTIONS).toHaveLength(6);
    expect(screen.queryByRole("searchbox")).toBeNull();
    fireEvent.click(button);
    expect(screen.getByText(first.answer)).toBeTruthy();
});

it("leaves a professor the full page, whatever this browser remembers", async () => {
    await openAt("/help", { role: "professor" });
    expect(await screen.findByRole("searchbox", { name: "Search help" })).toBeTruthy();
});
