// @vitest-environment jsdom
// Classes and subjects for the administrator (spec/roles/admin.md §6, §7,
// T-JM-74): the class list's filters, one class's roster with no scores, and
// fixing a subject's name with the duplicate check.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { AdminClass } from "./AdminClass";
import { AdminClasses } from "./AdminClasses";
import { AdminSubjects } from "./AdminSubjects";

setupBrowserTests();

const CLASS = {
    id: 12,
    subjectCode: "IT101",
    subjectName: "Web Development",
    programSection: "BSIT-2A",
    semester: "first",
    academicYear: "2026-2027",
    professorName: "Maria Santos",
    kind: "professor",
    status: "verified",
    studentCount: 1,
};
const page = (items) => ({
    data: items,
    meta: { current_page: 1, last_page: 1, total: items.length },
});

async function renderAt(path, routes) {
    const server = fakeApi({
        "GET /user": () => ({ data: { ...TEST_STUDENT, role: "admin" } }),
        "GET /admin/summary": () => ({ data: {} }),
        ...routes,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={[path]}>
            <RequireRole roles={["admin"]}>
                <Routes>
                    <Route path="/admin/classes" element={<AdminClasses />} />
                    <Route path="/admin/classes/:classId" element={<AdminClass />} />
                    <Route path="/admin/subjects" element={<AdminSubjects />} />
                </Routes>
            </RequireRole>
        </MemoryRouter>,
    );
    return server;
}

describe("AdminClasses", () => {
    it("lists the classes with the filters from the address", async () => {
        const server = await renderAt("/admin/classes?kind=professor&semester=first", {
            "GET /admin/classes": () => page([CLASS]),
        });
        const link = await screen.findByRole("link", { name: /IT101 · BSIT-2A · Maria Santos/ });
        expect(link.getAttribute("href")).toBe("/admin/classes/12");
        expect(within(link).getByText(/1 student$/)).toBeTruthy();
        expect(server.callsTo("GET", "/admin/classes")[0].query).toEqual({
            semester: "first",
            kind: "professor",
            page: 1,
        });
    });

    it("shows one class's roster, each student opening their account", async () => {
        await renderAt("/admin/classes/12", {
            "GET /admin/classes/:id": () => ({
                data: {
                    ...CLASS,
                    ruleName: "Web Lab Rule",
                    roster: [
                        {
                            id: 3,
                            name: "Ysa Ang",
                            email: "ysa@student.edu",
                            programSection: "BSIT-2A",
                        },
                    ],
                },
            }),
        });
        expect((await screen.findByRole("link", { name: "Ysa Ang" })).getAttribute("href")).toBe(
            "/admin/accounts/3",
        );
        expect(screen.getByText("Web Lab Rule")).toBeTruthy();
        expect(screen.getByText("Students (1)")).toBeTruthy();
    });
});

describe("AdminSubjects", () => {
    it("fixes a subject's name, and shows the duplicate message", async () => {
        let attempts = 0;
        const subject = {
            id: 5,
            subjectCode: "IT101",
            subjectName: "Web Developmnet",
            classCount: 2,
        };
        const server = await renderAt("/admin/subjects", {
            "GET /admin/subjects": () => page([subject]),
            "PATCH /admin/subjects/:id": ({ body }) => {
                attempts += 1;
                if (attempts === 1) {
                    return {
                        status: 422,
                        data: {
                            message: "A subject with this code and name already exists.",
                            errors: {
                                subjectCode: ["A subject with this code and name already exists."],
                            },
                        },
                    };
                }
                return { data: { ...subject, ...body } };
            },
        });
        fireEvent.click(await screen.findByRole("button", { name: "Edit IT101 Web Developmnet" }));
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("The change shows on all 2 of its classes.")).toBeTruthy();
        fireEvent.change(within(dialog).getByLabelText("Subject name"), {
            target: { value: "Web Development" },
        });
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Save subject" }));
        });
        expect(
            within(dialog).getByText("A subject with this code and name already exists."),
        ).toBeTruthy();

        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Save subject" }));
        });
        expect(server.callsTo("PATCH", "/admin/subjects/5")[1].body).toEqual({
            subjectCode: "IT101",
            subjectName: "Web Development",
        });
        expect(await screen.findByText("Saved IT101 Web Development.")).toBeTruthy();
    });
});
