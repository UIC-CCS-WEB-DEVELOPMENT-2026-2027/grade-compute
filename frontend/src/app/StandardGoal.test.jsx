// @vitest-environment jsdom
// My Goal's address, /student/goal (F29): "Which subject?" in Simple view, and
// My Subjects in Standard.
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { App } from "@/app/App";
import {
    clearDisplayPreferences,
    setDisplayPreferences,
    startDisplayPreferences,
} from "@/hooks/useDisplayPreferences";
import { loadSession } from "@/services/auth";
import { fakeApi, NETWORK_ERROR, TEST_PROFILE } from "@/test/api";
import { studentRoutes } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";

setupBrowserTests();
let stop = () => {};
beforeEach(() => window.history.pushState({}, "", "/student/goal"));
afterEach(() => {
    stop();
    clearDisplayPreferences();
    window.history.pushState({}, "", "/");
});

async function openGoal({ remembers = {}, profile = () => ({ data: TEST_PROFILE }) } = {}) {
    fakeApi({ ...studentRoutes(), "GET /profile": profile });
    setDisplayPreferences(remembers);
    await loadSession({ force: true });
    stop = startDisplayPreferences();
    render(<App />);
}
const heading = (name) => screen.findByRole("heading", { level: 1, name });
const simple = () => ({ data: { ...TEST_PROFILE, displayPreferences: { view: "simple" } } });

it("asks which subject in Simple view", async () => {
    await openGoal({ remembers: { view: "simple" }, profile: simple });
    expect(await heading("Which subject?")).toBeTruthy();
});

it("opens My Subjects in Standard", async () => {
    await openGoal();
    expect(await heading("My Subjects")).toBeTruthy();
    expect(window.location.pathname).toBe("/student/subject");
});

// A new browser, or one another student used: it starts in Standard.
it("waits for the account's choice on a browser that remembers Standard", async () => {
    await openGoal({ profile: simple });
    expect(await heading("Which subject?")).toBeTruthy();
    expect(window.location.pathname).toBe("/student/goal");
});

it("opens My Subjects when the account's choice can't be read", async () => {
    await openGoal({ profile: () => NETWORK_ERROR });
    expect(await heading("My Subjects")).toBeTruthy();
});
