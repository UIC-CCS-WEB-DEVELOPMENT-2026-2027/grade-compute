// @vitest-environment jsdom
// One student address, two views (F29).
import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { clearDisplayPreferences, setDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { setupBrowserTests } from "@/test/browser.js";
import { StudentView } from "./StudentView";

setupBrowserTests();
afterEach(() => clearDisplayPreferences());

it("shows the view the student chose, and changes at once", () => {
    render(<StudentView standard={<p>Standard screen</p>} simple={<p>Simple screen</p>} />);
    expect(screen.getByText("Standard screen")).toBeTruthy();
    act(() => setDisplayPreferences({ view: "simple" }));
    expect(screen.getByText("Simple screen")).toBeTruthy();
    expect(screen.queryByText("Standard screen")).toBeNull();
});
