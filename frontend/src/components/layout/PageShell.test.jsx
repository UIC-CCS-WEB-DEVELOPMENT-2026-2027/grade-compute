// @vitest-environment jsdom
// The page shell (AUDIT G2, T-JM-96): the sidebar, header and footer around a
// page, or only the page in full screen ("bare").
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { PageShell } from "./PageShell";

setupBrowserTests();

// Signed in as a professor, as the class record's page is.
async function renderShell(props) {
    fakeApi({
        "GET /user": () => ({ data: { ...TEST_STUDENT, id: 9, role: "professor" } }),
        "GET /classes": () => ({ data: [] }),
    });
    await loadSession({ force: true });
    const router = createMemoryRouter([
        {
            path: "*",
            element: (
                <RequireRole roles={["professor"]}>
                    <PageShell {...props}>The page</PageShell>
                </RequireRole>
            ),
        },
    ]);
    render(<RouterProvider router={router} />);
    await screen.findByText("The page");
}

describe("PageShell", () => {
    it("puts the sidebar and the footer around the page", async () => {
        await renderShell({});
        expect(screen.getByRole("navigation", { name: "Sidebar navigation" })).toBeTruthy();
        expect(screen.getByRole("contentinfo")).toBeTruthy();
    });

    it("shows only the page in full screen", async () => {
        await renderShell({ bare: true });
        expect(screen.getByRole("main").textContent).toBe("The page");
        expect(screen.queryByRole("navigation", { name: "Sidebar navigation" })).toBeNull();
        expect(screen.queryByRole("contentinfo")).toBeNull();
    });
});
