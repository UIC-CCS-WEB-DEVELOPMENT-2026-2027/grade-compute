// @vitest-environment jsdom
// The route guard for every role (T-JM-62): each role reaches its own pages
// and no other's; a pending professor sees only that they're waiting; an
// account with a temporary password sees only the form to choose a new one.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { RequireRole } from "./RequireRole";
import { ROLES } from "./roles";

setupBrowserTests();

function Where() {
    const location = useLocation();
    return (
        <p>
            At {location.pathname}, back to {location.state?.from ?? "nothing"}
        </p>
    );
}

function guarded(roles, name) {
    return (
        <RequireRole roles={roles}>
            <p>{name} page</p>
        </RequireRole>
    );
}

function renderGuard(path) {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route path="/" element={<Where />} />
                <Route path="/student/dashboard" element={guarded(["student"], "Student")} />
                <Route path="/professor/classes" element={guarded(["professor"], "Professor")} />
                <Route path="/admin" element={guarded(["admin"], "Admin")} />
                <Route path="/parent" element={guarded(["parent"], "Parent")} />
                <Route path="/settings" element={guarded(ROLES, "Settings")} />
            </Routes>
        </MemoryRouter>,
    );
}

async function signInAs(user) {
    fakeApi({ "GET /user": () => ({ data: { ...TEST_STUDENT, ...user } }) });
    await loadSession({ force: true });
}

describe("RequireRole", () => {
    it.each([
        ["professor", "/professor/classes", "Professor"],
        ["admin", "/admin", "Admin"],
        ["parent", "/parent", "Parent"],
        ["student", "/student/dashboard", "Student"],
    ])("shows a %s their own page and Settings", async (role, path, name) => {
        await signInAs({ role });
        const { unmount } = renderGuard(path);
        expect(screen.getByText(`${name} page`)).toBeTruthy();
        unmount();

        renderGuard("/settings");
        expect(screen.getByText("Settings page")).toBeTruthy();
    });

    it.each([
        ["professor", "/student/dashboard", "Professor"],
        ["student", "/admin", "Student"],
        ["parent", "/professor/classes", "Parent"],
        ["admin", "/parent", "Admin"],
    ])("sends a %s away from another role's page to their own", async (role, path, name) => {
        await signInAs({ role });
        renderGuard(path);
        expect(screen.getByText(`${name} page`)).toBeTruthy();
    });

    it("sends anyone not signed in to the login page, keeping the way back", async () => {
        fakeApi({ "GET /user": () => ({ status: 401, data: {} }) });
        await loadSession({ force: true });
        renderGuard("/admin");
        expect(screen.getByText("At /, back to /admin")).toBeTruthy();
    });

    it("shows a pending professor only that they're waiting, with Log Out", async () => {
        await signInAs({ role: "professor", status: "pending" });
        renderGuard("/professor/classes");

        expect(screen.getByRole("heading", { name: "Waiting for approval" })).toBeTruthy();
        expect(
            screen.getByText("Your professor account is waiting for an administrator's approval."),
        ).toBeTruthy();
        expect(screen.queryByText("Professor page")).toBeNull();
        expect(screen.queryByRole("navigation")).toBeNull();

        const server = fakeApi({ "POST /logout": () => ({ status: 204 }) });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Log Out" }));
        });
        expect(server.callsTo("POST", "/logout")).toHaveLength(1);
        expect(await screen.findByText(/^At \/,/)).toBeTruthy();
    });

    it("shows only the new password form to an account with a temporary password", async () => {
        await signInAs({ role: "admin", mustChangePassword: true });
        renderGuard("/settings");

        expect(screen.getByRole("heading", { name: "Choose a new password" })).toBeTruthy();
        expect(screen.queryByText("Settings page")).toBeNull();
        expect(screen.getByRole("button", { name: "Log Out" })).toBeTruthy();
    });
});
