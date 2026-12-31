// @vitest-environment jsdom
// The route guard for every role (T-JM-62): each role reaches its own pages
// and no other's; an account with a temporary password sees only the form to
// choose a new one.
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeAll, describe, expect, it } from "vitest";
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
        ["student", "/parent", "Student"],
        ["parent", "/professor/classes", "Parent"],
    ])("sends a %s away from another role's page to their own", async (role, path, name) => {
        await signInAs({ role });
        renderGuard(path);
        expect(screen.getByText(`${name} page`)).toBeTruthy();
    });

    it("sends anyone not signed in to the login page, keeping the way back", async () => {
        fakeApi({ "GET /user": () => ({ status: 401, data: {} }) });
        await loadSession({ force: true });
        renderGuard("/parent");
        expect(screen.getByText("At /, back to /parent")).toBeTruthy();
    });

    it("shows only the new password form to an account with a temporary password", async () => {
        await signInAs({ role: "professor", mustChangePassword: true });
        renderGuard("/settings");

        expect(screen.getByRole("heading", { name: "Choose a new password" })).toBeTruthy();
        expect(screen.queryByText("Settings page")).toBeNull();
        expect(screen.getByRole("button", { name: "Log Out" })).toBeTruthy();
    });

    describe("consent to the Privacy Notice (F31, T-JM-128)", () => {
        // The guard loads it when it's needed, which can take a moment the first time.
        beforeAll(() => import("@/pages/auth/ConsentFirst"));

        it.each(["needed", "waiting", "refused"])(
            "opens no page while it is %s",
            async (consent) => {
                const day = "2026-11-25T02:00:00.000000Z";
                await signInAs({ consent, consentUntil: day, deletedOn: day });
                renderGuard("/student/dashboard");
                expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
                expect(screen.queryByText("Student page")).toBeNull();
            },
        );

        it("comes after a temporary password", async () => {
            await signInAs({ consent: "needed", mustChangePassword: true });
            renderGuard("/student/dashboard");
            expect(screen.getByRole("heading", { name: "Choose a new password" })).toBeTruthy();
        });

        it.each(["given", undefined])("opens the page once it is %s", async (consent) => {
            await signInAs({ consent });
            renderGuard("/student/dashboard");
            expect(screen.getByText("Student page")).toBeTruthy();
        });
    });
});
