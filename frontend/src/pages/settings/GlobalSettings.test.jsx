// @vitest-environment jsdom
// The Settings page (F14): its sections open one at a time, a student's
// Account has Parents and guardians, and deleting the account asks for the
// password. The saving is tested in useGlobalSettings.test.js.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { clearDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { downloadFile } from "@/lib/dom/downloadFile";
import { loadSession } from "@/services/auth";
import { NETWORK_ERROR, TEST_PROFILE, TEST_STUDENT, fakeApi } from "@/test/api";
import { CURRENT_SEMESTER, makeApiEnrolments, studentRoutes } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { RequireStudent } from "@/app/RequireStudent";
import { GlobalSettings } from "./GlobalSettings";

vi.mock("@/lib/dom/downloadFile", () => ({ downloadFile: vi.fn() }));

setupBrowserTests();

const SECTIONS = ["Profile", "Account", "Security", "Display", "Account Actions"];

function renderPage(routes = {}, address = "/settings") {
    const server = fakeApi({
        ...studentRoutes(),
        "GET /profile": () => ({ data: TEST_PROFILE }),
        "GET /sessions": () => ({ data: [] }),
        "GET /parent-links": () => ({ data: [] }),
        "GET /guardians": () => ({ data: [] }),
        ...routes,
    });
    render(
        <MemoryRouter initialEntries={[address]}>
            <Routes>
                <Route
                    path="/settings"
                    element={
                        <RequireStudent>
                            <GlobalSettings />
                        </RequireStudent>
                    }
                />
                <Route path="*" element={<p>Opened another page</p>} />
            </Routes>
        </MemoryRouter>,
    );
    return server;
}

// Settings as another role sees it.
async function renderPageAs(role) {
    fakeApi({
        "GET /user": () => ({ data: { ...TEST_STUDENT, role } }),
        "GET /profile": () => ({ data: TEST_PROFILE }),
        "GET /sessions": () => ({ data: [] }),
        "GET /classes": () => ({ data: [] }),
        "GET /parent-links": () => ({ data: [] }),
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={["/settings"]}>
            <RequireRole roles={[role]}>
                <GlobalSettings />
            </RequireRole>
        </MemoryRouter>,
    );
}

async function open(section) {
    const tab = await screen.findByRole("tab", { name: section });
    await act(async () => {
        fireEvent.click(tab);
    });
}

describe("opened from a parent's request (T-JM-195)", () => {
    const heading = () => screen.findByRole("heading", { name: "Parents and guardians" });

    it("opens Account at Parents and guardians", async () => {
        renderPage({}, "/settings?section=parents");
        const title = await heading();
        await waitFor(() => expect(document.activeElement).toBe(title));
    });

    it("goes there only once", async () => {
        renderPage({}, "/settings?section=parents");
        const title = await heading();
        await waitFor(() => expect(document.activeElement).toBe(title));
        await open("Display");
        await open("Account");
        await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
        expect(document.activeElement).not.toBe(await heading());
    });
});

describe("the sections", () => {
    it.each([
        ["Account", "Full name"],
        ["Display", "Easier reading"],
    ])("opens %s", async (section, control) => {
        renderPage();
        await open(section);
        expect(await screen.findByLabelText(control)).toBeTruthy();
        expect(screen.getByRole("heading", { level: 2, name: section })).toBeTruthy();
    });

    // Nothing sends notifications yet, so there is no switch for them (T-JM-192).
    it("are only the ones that do something", async () => {
        renderPage();
        await screen.findByRole("tab", { name: "Profile" });
        expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(SECTIONS);
    });

    it("opens Security with the password and the sessions", async () => {
        renderPage();
        await open("Security");
        expect(await screen.findByRole("button", { name: /^Password/ })).toBeTruthy();
        expect(screen.getByRole("button", { name: /^Login Activity/ })).toBeTruthy();
    });

    it("has Parents and guardians in a student's Account", async () => {
        renderPage();
        await open("Account");
        expect(await screen.findByRole("region", { name: "Parents and guardians" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Create a link" })).toBeTruthy();
    });
});

describe("Privacy (F31, T-JM-128)", () => {
    it("is in Account only", async () => {
        renderPage();
        await open("Account");
        expect(await screen.findByRole("region", { name: "Privacy" })).toBeTruthy();
        await open("Security");
        expect(screen.queryByRole("region", { name: "Privacy" })).toBeNull();
    });
});

describe("Help & Resources", () => {
    it.each(SECTIONS)("opens the Help page from %s", async (section) => {
        renderPage();
        await open(section);
        const help = await screen.findByRole("link", { name: /Help & Resources/ });
        expect(help.getAttribute("href")).toBe("/help");
    });
});

describe("Simple view", () => {
    afterEach(() => clearDisplayPreferences());

    it("changes the menu at once and stays on Settings", async () => {
        renderPage({
            "PATCH /profile": ({ body }) => ({ data: { ...TEST_PROFILE, ...body } }),
        });
        await open("Display");
        expect(
            screen.getByText("Bigger text and simpler screens, one thing at a time."),
        ).toBeTruthy();
        expect(screen.queryByRole("link", { name: "My Goal" })).toBeNull();

        await act(async () => {
            fireEvent.click(screen.getByRole("switch", { name: "Simple view" }));
        });
        expect(screen.getByRole("switch", { name: "Simple view" }).ariaChecked).toBe("true");
        expect(screen.getByRole("link", { name: "My Goal" })).toBeTruthy();
        expect(screen.getByRole("heading", { level: 2, name: "Display" })).toBeTruthy();
    });

    it.each(["professor", "parent"])("isn't offered to a %s", async (role) => {
        await renderPageAs(role);
        await open("Display");
        expect(screen.getByRole("switch", { name: "Easier reading" })).toBeTruthy();
        expect(screen.queryByRole("switch", { name: "Simple view" })).toBeNull();
    });
});

describe("Download your grades (T-3)", () => {
    const LAST_YEAR = { semester: "second", academicYear: "2025-2026" };
    const semesters = [
        { ...CURRENT_SEMESTER, isCurrent: true },
        { ...LAST_YEAR, isCurrent: false },
    ];

    afterEach(() => downloadFile.mockClear());

    async function download(routes) {
        renderPage({ "GET /enrolments/semesters": () => ({ data: semesters }), ...routes });
        await open("Account Actions");
        await act(async () => {
            fireEvent.click(await screen.findByRole("button", { name: "Download your grades" }));
        });
    }

    it("saves every semester's scores as one CSV file", async () => {
        await download({
            "GET /enrolments": ({ query }) => {
                const [enrolment] = makeApiEnrolments();
                const subjectCode = query.semester === "second" ? "OLD1" : "IT101";
                return { data: [{ ...enrolment, class: { ...enrolment.class, subjectCode } }] };
            },
        });
        expect(await screen.findByText("Your grades were downloaded.")).toBeTruthy();
        expect(downloadFile).toHaveBeenCalledTimes(1);
        const [text, name, type] = downloadFile.mock.calls[0];
        expect(name).toBe("compugrade-grades.csv");
        expect(type).toContain("text/csv");
        const lines = text.split("\r\n");
        expect(lines[1]).toContain("First Semester,2026–2027,IT101");
        expect(lines[5]).toContain("Second Semester,2025–2026,OLD1");
    });

    it("says so when there is nothing to save", async () => {
        await download({ "GET /enrolments": () => ({ data: [] }) });
        expect(await screen.findByText("You have no grades to download yet.")).toBeTruthy();
        expect(downloadFile).not.toHaveBeenCalled();
    });

    it("saves nothing when one semester can't be loaded", async () => {
        await download({
            "GET /enrolments": ({ query }) =>
                query.semester === "second" ? NETWORK_ERROR : { data: makeApiEnrolments() },
        });
        expect(await screen.findByText(/connection|reach/i)).toBeTruthy();
        expect(downloadFile).not.toHaveBeenCalled();
        expect(screen.queryByText("Your grades were downloaded.")).toBeNull();
    });

    it.each(["professor", "parent"])("isn't offered to a %s", async (role) => {
        await renderPageAs(role);
        await open("Account Actions");
        expect(await screen.findByText("Download account data")).toBeTruthy();
        expect(screen.queryByText("Download your grades")).toBeNull();
    });
});

describe("deleting the account", () => {
    it("asks for the password first, and says so when it's empty", async () => {
        const server = renderPage({ "DELETE /user": () => ({ status: 204 }) });
        await open("Account Actions");
        fireEvent.click(await screen.findByRole("button", { name: "Delete" }));

        const password = screen.getByLabelText("Type your password to delete your account");
        expect(password.type).toBe("password");
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
        });
        expect(screen.getByText("Enter your password to delete your account.")).toBeTruthy();
        expect(server.callsTo("DELETE", "/user")).toHaveLength(0);

        fireEvent.change(password, { target: { value: "password123" } });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
        });
        expect(server.callsTo("DELETE", "/user")[0].body).toEqual({ password: "password123" });
    });
});
