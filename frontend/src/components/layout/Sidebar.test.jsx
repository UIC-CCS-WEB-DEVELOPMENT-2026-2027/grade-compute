// @vitest-environment jsdom
// The Sidebar's subject list through the API (F5, F13): the current
// semester's subjects, their loading, couldn't-load and empty states, and
// Remove subject, which can't be sent twice; and each other role's menu
// (T-JM-62).
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { NETWORK_ERROR, TEST_STUDENT, fakeApi } from "@/test/api";
import { makeApiEnrolments, withGradeStatus } from "@/test/apiFixtures.js";
import { setupBrowserTests } from "@/test/browser.js";
import { RequireRole } from "@/app/RequireRole";
import { RequireStudent } from "@/app/RequireStudent";
import { loadSession } from "@/services/auth";
import { Sidebar } from "./Sidebar";

setupBrowserTests();

function Where() {
    return <p>At {useLocation().pathname}</p>;
}

// The seed student's subjects as ones they added themselves.
const ownSubjects = () =>
    makeApiEnrolments().map((enrolment) => ({
        ...enrolment,
        class: { ...enrolment.class, isProfessorsClass: false },
    }));

// On a subject page the My Subjects list is open; each row has a Remove button.
function renderSidebar(path = "/student/subject") {
    return render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route
                    path="*"
                    element={
                        <RequireStudent>
                            <Sidebar />
                            <Where />
                        </RequireStudent>
                    }
                />
            </Routes>
        </MemoryRouter>,
    );
}

const removeButtons = () =>
    screen
        .queryAllByRole("button", { name: /^Remove .* from your subjects$/ })
        .map((button) => button.getAttribute("aria-label"));

describe("enrolled subjects", () => {
    it("lists the current semester's subjects", async () => {
        fakeApi({ "GET /enrolments": () => ({ data: ownSubjects() }) });
        renderSidebar();
        await screen.findByRole("button", { name: /^Remove IT101/ });
        expect(removeButtons()).toEqual([
            "Remove IT101 - Computer Systems Servicing from your subjects",
        ]);
        expect(
            screen
                .getByRole("link", { name: /IT101 - Computer Systems Servicing/ })
                .getAttribute("href"),
        ).toBe("/student/subject/101");
    });

    it("offers no Remove for a subject the student can't change (F27)", async () => {
        const [enrolment] = ownSubjects();
        fakeApi({ "GET /enrolments": () => ({ data: [withGradeStatus(enrolment, "finalized")] }) });
        renderSidebar();
        await screen.findByRole("link", { name: /IT101 - Computer Systems Servicing/ });
        expect(removeButtons()).toEqual([]);
    });

    it("shows the list's shape while it loads", () => {
        fakeApi({ "GET /enrolments": () => new Promise(() => {}) });
        renderSidebar();
        expect(screen.getByText("Loading your subjects…")).toBeTruthy();
    });

    it("offers Try again when the list couldn't be loaded", async () => {
        let fail = true;
        fakeApi({
            "GET /enrolments": () => (fail ? NETWORK_ERROR : { data: ownSubjects() }),
        });
        renderSidebar();
        expect(await screen.findByText("Your subjects couldn't be loaded")).toBeTruthy();

        fail = false;
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(await screen.findByRole("button", { name: /^Remove IT101/ })).toBeTruthy();
    });
});

describe("with no subjects (F23)", () => {
    it("says so and links to the add-subject form", async () => {
        fakeApi({ "GET /enrolments": () => ({ data: [] }) });
        renderSidebar();

        expect(await screen.findByText("No subjects yet")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Add subject" }).getAttribute("href")).toBe(
            "/student/subject?add=subject",
        );
    });
});

describe("removing a subject (F5)", () => {
    async function openRemove(routes, path) {
        let enrolments = ownSubjects();
        const server = fakeApi({
            "GET /enrolments": () => ({ data: enrolments }),
            "DELETE /enrolments/:id": () => {
                enrolments = [];
                return { status: 204 };
            },
            ...routes,
        });
        renderSidebar(path);
        fireEvent.click(await screen.findByRole("button", { name: /^Remove IT101/ }));
        return server;
    }

    it("removes it through the API and reads the list again", async () => {
        const server = await openRemove();
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Yes, remove it" }));
        });

        expect(server.callsTo("DELETE", "/enrolments/101")).toHaveLength(1);
        expect(await screen.findByText("No subjects yet")).toBeTruthy();
    });

    it("leaves the subject's page when that subject is removed", async () => {
        await openRemove({}, "/student/subject/101");
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Yes, remove it" }));
        });
        expect(await screen.findByText("At /student/dashboard")).toBeTruthy();
    });

    it("leaves a professor's class, which keeps its records (T-JM-161)", async () => {
        const server = fakeApi({
            "GET /enrolments": () => ({ data: makeApiEnrolments() }),
            "DELETE /enrolments/:id": () => ({ status: 204 }),
        });
        renderSidebar();
        fireEvent.click(
            await screen.findByRole("button", {
                name: "Leave IT101 - Computer Systems Servicing",
            }),
        );
        const dialog = await screen.findByRole("alertdialog");
        expect(within(dialog).getByText("Leave IT101?")).toBeTruthy();
        expect(
            within(dialog).getByText(
                "Your professor keeps your official scores, questions and attendance. If you join again, everything comes back, your own scores and targets too.",
            ),
        ).toBeTruthy();
        expect(within(dialog).getByRole("button", { name: "Stay" })).toBeTruthy();
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Leave class" }));
        });
        expect(server.callsTo("DELETE", "/enrolments/101")).toHaveLength(1);
    });

    it("keeps the dialog open with the API's message when it fails", async () => {
        await openRemove({ "DELETE /enrolments/:id": () => ({ status: 500, data: {} }) });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Yes, remove it" }));
        });

        expect(
            await screen.findByText("Something went wrong on our side. Try again."),
        ).toBeTruthy();
        expect(screen.getByRole("button", { name: "Yes, remove it" })).toBeTruthy();
    });

    it("can't be sent twice while it's on its way", async () => {
        const server = await openRemove({ "DELETE /enrolments/:id": () => new Promise(() => {}) });
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Yes, remove it" }));
        });
        const button = screen.getByRole("button", { name: "Removing…" });
        expect(button.disabled).toBe(true);
        fireEvent.click(button);
        expect(server.callsTo("DELETE", "/enrolments/101")).toHaveLength(1);
    });
});

describe("each role's menu", () => {
    async function renderAs(role, path) {
        const server = fakeApi({ "GET /user": () => ({ data: { ...TEST_STUDENT, role } }) });
        await loadSession({ force: true });
        render(
            <MemoryRouter initialEntries={[path]}>
                <RequireRole roles={[role]}>
                    <Sidebar />
                </RequireRole>
            </MemoryRouter>,
        );
        return server;
    }

    const links = () =>
        screen
            .getAllByRole("link")
            .map((link) => [link.textContent, link.getAttribute("href")])
            .filter(([text]) => text !== "Logout");

    it("gives a professor Classes, Grade Rules, Settings and Help, with no student data", async () => {
        const server = await renderAs("professor", "/professor/classes");
        expect(links()).toEqual([
            ["Classes", "/professor/classes"],
            ["Grade Rules", "/professor/rules"],
            ["Settings", "/settings"],
            ["Help", "/help"],
        ]);
        expect(screen.getByRole("link", { name: "Classes" }).hasAttribute("data-active")).toBe(
            true,
        );
        expect(server.callsTo("GET", "/enrolments")).toHaveLength(0);
    });

    it("gives a student Help, marked while it's open", async () => {
        await renderAs("student", "/help");
        const help = screen.getByRole("link", { name: "Help" });
        expect(help.getAttribute("href")).toBe("/help");
        expect(help.hasAttribute("data-active")).toBe(true);
    });

    it("gives a parent Students, Settings and Help", async () => {
        await renderAs("parent", "/parent/students/9");
        expect(links()).toEqual([
            ["Students", "/parent"],
            ["Settings", "/settings"],
            ["Help", "/help"],
        ]);
        expect(screen.getByRole("link", { name: "Students" }).hasAttribute("data-active")).toBe(
            true,
        );
    });
});
