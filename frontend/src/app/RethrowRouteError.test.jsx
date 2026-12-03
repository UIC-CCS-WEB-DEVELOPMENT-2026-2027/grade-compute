// @vitest-environment jsdom
// The top route's error element (T-JM-95): a page's error reaches the app-wide
// error boundary, not the data router's own error screen.
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { RethrowRouteError } from "./RethrowRouteError";

function Crashing() {
    throw new Error("Render failed");
}

let consoleError;
let consoleWarn;

beforeEach(() => {
    // React, the router and the boundary all report the error; keep the output clean.
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
    cleanup();
    consoleError.mockRestore();
    consoleWarn.mockRestore();
});

describe("RethrowRouteError", () => {
    it("passes a page's error on to the app-wide error boundary", () => {
        const router = createMemoryRouter([
            {
                element: <Outlet />,
                errorElement: <RethrowRouteError />,
                children: [{ path: "/", element: <Crashing /> }],
            },
        ]);
        render(
            <ErrorBoundary>
                <RouterProvider router={router} />
            </ErrorBoundary>,
        );

        expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeTruthy();
        expect(screen.queryByText(/Unexpected Application Error/)).toBeNull();
    });
});
