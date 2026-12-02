// @vitest-environment jsdom
// Accounts for the administrator (spec/roles/admin.md §4, T-JM-73): the list
// with its filters, a new administrator, one account with its parent links,
// deactivating it and a temporary password.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { AdminAccount } from "./AdminAccount";
import { AdminAccounts } from "./AdminAccounts";

setupBrowserTests();

const ADMIN = { ...TEST_STUDENT, id: 1, role: "admin" };
const YSA = {
    id: 3,
    name: "Ysa Ang",
    email: "ysa@student.edu",
    role: "student",
    status: "active",
    registeredAt: "2026-11-10T02:00:00.000000Z",
    programSection: "BSIT-2A",
    mustChangePassword: false,
};
const page = (items) => ({
    data: items,
    meta: { current_page: 1, last_page: 1, total: items.length },
});

async function renderAt(path, routes) {
    const server = fakeApi({
        "GET /user": () => ({ data: ADMIN }),
        "GET /admin/summary": () => ({ data: {} }),
        ...routes,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={[path]}>
            <RequireRole roles={["admin"]}>
                <Routes>
                    <Route path="/admin/accounts" element={<AdminAccounts />} />
                    <Route path="/admin/accounts/:userId" element={<AdminAccount />} />
                </Routes>
            </RequireRole>
        </MemoryRouter>,
    );
    return server;
}

describe("AdminAccounts", () => {
    it("lists accounts and filters them by role and a search", async () => {
        const server = await renderAt("/admin/accounts?role=student", {
            "GET /admin/users": () => page([YSA]),
        });
        const link = await screen.findByRole("link", { name: /Ysa Ang/ });
        expect(link.getAttribute("href")).toBe("/admin/accounts/3");
        expect(screen.getByText(/ysa@student.edu · Student · BSIT-2A/)).toBeTruthy();
        expect(server.callsTo("GET", "/admin/users")[0].query).toEqual({
            role: "student",
            page: 1,
        });

        fireEvent.change(screen.getByLabelText("Name or email"), { target: { value: " ysa " } });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Search" }));
        });
        expect(server.callsTo("GET", "/admin/users").at(-1).query).toEqual({
            role: "student",
            search: "ysa",
            page: 1,
        });
    });

    it("creates an administrator, showing the API's messages under the fields", async () => {
        let attempts = 0;
        const server = await renderAt("/admin/accounts", {
            "GET /admin/users": () => page([YSA]),
            "POST /admin/users": () => {
                attempts += 1;
                if (attempts === 1) {
                    return {
                        status: 422,
                        data: {
                            message: "An account already uses this email.",
                            errors: { email: ["An account already uses this email."] },
                        },
                    };
                }
                return { status: 201, data: { data: { id: 9, name: "Ben Cruz" } } };
            },
        });
        fireEvent.click(await screen.findByRole("button", { name: "New administrator" }));
        const dialog = await screen.findByRole("dialog");
        fireEvent.change(within(dialog).getByLabelText("Full name"), {
            target: { value: "Ben Cruz" },
        });
        fireEvent.change(within(dialog).getByLabelText("Email"), {
            target: { value: "ysa@student.edu" },
        });
        fireEvent.change(within(dialog).getByLabelText("Temporary password"), {
            target: { value: "Temp#2026" },
        });
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Create administrator" }));
        });
        expect(within(dialog).getByText("An account already uses this email.")).toBeTruthy();

        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Create administrator" }));
        });
        expect(server.callsTo("POST", "/admin/users")[1].body).toEqual({
            name: "Ben Cruz",
            email: "ysa@student.edu",
            temporaryPassword: "Temp#2026",
        });
        expect(
            await screen.findByText(
                "Ben Cruz is an administrator now. They choose a new password when they first sign in.",
            ),
        ).toBeTruthy();
    });
});

describe("AdminAccount", () => {
    it("shows the account's parent links, and deactivates it after a confirmation", async () => {
        let account = {
            ...YSA,
            parentLinks: [
                {
                    id: 4,
                    relationship: "Mother",
                    status: "approved",
                    otherId: 8,
                    otherName: "Rosa Ang",
                    createdAt: "2026-11-10T02:00:00.000000Z",
                },
            ],
        };
        const server = await renderAt("/admin/accounts/3", {
            "GET /admin/users/:id": () => ({ data: account }),
            "PATCH /admin/users/:id": ({ body }) => {
                account = { ...account, status: body.status };
                return { data: account };
            },
        });
        expect(await screen.findByRole("link", { name: "Rosa Ang" })).toBeTruthy();
        expect(screen.getByText("Approved")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Deactivate" }));
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Deactivate Ysa Ang?")).toBeTruthy();
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Deactivate account" }));
        });
        expect(server.callsTo("PATCH", "/admin/users/3")[0].body).toEqual({
            status: "deactivated",
        });
        expect(await screen.findByText("Ysa Ang's account is deactivated.")).toBeTruthy();
        expect(await screen.findByRole("button", { name: "Reactivate" })).toBeTruthy();
    });

    it("sets a temporary password", async () => {
        const server = await renderAt("/admin/accounts/3", {
            "GET /admin/users/:id": () => ({ data: { ...YSA, parentLinks: [] } }),
            "PUT /admin/users/:id/temporary-password": () => ({ status: 204 }),
        });
        fireEvent.click(await screen.findByRole("button", { name: "Temporary password" }));
        const dialog = await screen.findByRole("dialog");
        fireEvent.change(within(dialog).getByLabelText("Temporary password"), {
            target: { value: "Temp#2026" },
        });
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Set temporary password" }));
        });
        expect(server.callsTo("PUT", "/admin/users/3/temporary-password")[0].body).toEqual({
            password: "Temp#2026",
        });
        expect(
            await screen.findByText("Ysa Ang must choose a new password when they next sign in."),
        ).toBeTruthy();
    });

    it("doesn't offer to deactivate your own account", async () => {
        await renderAt("/admin/accounts/1", {
            "GET /admin/users/:id": () => ({
                data: { ...YSA, id: 1, name: "System Admin", role: "admin", parentLinks: [] },
            }),
        });
        expect(await screen.findByRole("button", { name: "Temporary password" })).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Deactivate" })).toBeNull();
    });
});
