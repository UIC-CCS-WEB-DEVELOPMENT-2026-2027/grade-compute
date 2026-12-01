// @vitest-environment jsdom
// The administrator's overview and professor approvals (spec/roles/admin.md
// §2, §3, T-JM-71).
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { AdminOverview } from "./AdminOverview";
import { AdminProfessors } from "./AdminProfessors";

setupBrowserTests();

const SUMMARY = {
    waitingProfessors: 1,
    waitingRequests: 3,
    waitingParentLinks: 0,
    accountsByRole: { student: 40, professor: 4, admin: 1, parent: 2 },
};
const PENDING = {
    id: 5,
    name: "Ana Lim",
    email: "ana@faculty.edu",
    role: "professor",
    status: "pending",
    registeredAt: "2026-11-10T02:00:00.000000Z",
};

async function renderAs(page, routes) {
    const server = fakeApi({
        "GET /user": () => ({ data: { ...TEST_STUDENT, role: "admin" } }),
        "GET /admin/summary": () => ({ data: SUMMARY }),
        ...routes,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter>
            <RequireRole roles={["admin"]}>{page}</RequireRole>
        </MemoryRouter>,
    );
    return server;
}

describe("AdminOverview", () => {
    it("shows what waits and the accounts by role, each with a link", async () => {
        await renderAs(<AdminOverview />);

        const professors = await screen.findByRole("link", {
            name: /Professors waiting for approval/,
        });
        expect(professors.getAttribute("href")).toBe("/admin/professors");
        expect(within(professors).getByText("1")).toBeTruthy();
        expect(screen.getByRole("link", { name: /40\s*Students/ }).getAttribute("href")).toBe(
            "/admin/accounts?role=student",
        );
    });
});

describe("AdminProfessors", () => {
    it("approves a waiting professor", async () => {
        let pending = [PENDING];
        const server = await renderAs(<AdminProfessors />, {
            "GET /admin/users": () => ({
                data: pending,
                meta: { current_page: 1, last_page: 1, total: pending.length },
            }),
            "POST /admin/users/:id/approve": () => {
                pending = [];
                return { data: { ...PENDING, status: "active" } };
            },
        });
        expect(await screen.findByText(/ana@faculty.edu · registered Nov 10, 2026/)).toBeTruthy();
        expect(server.callsTo("GET", "/admin/users")[0].query).toEqual({
            role: "professor",
            status: "pending",
            page: 1,
        });

        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Approve Ana Lim" }));
        });
        expect(
            await screen.findByText("Ana Lim can now use the professor workspace."),
        ).toBeTruthy();
        expect(await screen.findByText("No professors waiting")).toBeTruthy();
    });

    it("asks before rejecting a professor", async () => {
        const server = await renderAs(<AdminProfessors />, {
            "GET /admin/users": () => ({
                data: [PENDING],
                meta: { current_page: 1, last_page: 1, total: 1 },
            }),
            "POST /admin/users/:id/reject": () => ({ data: { ...PENDING, status: "deactivated" } }),
        });
        fireEvent.click(await screen.findByRole("button", { name: "Reject Ana Lim" }));
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Reject Ana Lim?")).toBeTruthy();
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Reject account" }));
        });

        expect(server.callsTo("POST", "/admin/users/5/reject")).toHaveLength(1);
        expect(await screen.findByText("Ana Lim's account was rejected.")).toBeTruthy();
    });
});
