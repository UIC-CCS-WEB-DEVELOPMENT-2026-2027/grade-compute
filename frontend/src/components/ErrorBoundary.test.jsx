// @vitest-environment jsdom
// The app-wide error boundary (T-25, docs/archive/ERROR_HANDLING_REVIEW.md E6).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "./ErrorBoundary.jsx";

const crash = new Error("Render failed");

function Crashing() {
    throw crash;
}

let consoleError;

beforeEach(() => {
    // React and the boundary both report the error; keep the test output clean.
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
    cleanup();
    consoleError.mockRestore();
});

describe("ErrorBoundary", () => {
    it("shows its children when nothing goes wrong", () => {
        render(
            <ErrorBoundary>
                <p>The page</p>
            </ErrorBoundary>,
        );

        expect(screen.getByText("The page")).toBeTruthy();
    });

    it("shows the message and the two ways out instead of a blank page", () => {
        render(
            <ErrorBoundary>
                <Crashing />
            </ErrorBoundary>,
        );

        expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeTruthy();
        expect(
            screen.getByText(
                "This screen ran into a problem. Reload the page, or go back to the Dashboard.",
            ),
        ).toBeTruthy();
        expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Go to the Dashboard" }).getAttribute("href")).toBe(
            "/student/dashboard",
        );
    });

    it("logs the error to the console", () => {
        render(
            <ErrorBoundary>
                <Crashing />
            </ErrorBoundary>,
        );

        expect(consoleError).toHaveBeenCalledWith(
            "CompUGrade: a screen failed to render.",
            crash,
            expect.any(String),
        );
    });
});
