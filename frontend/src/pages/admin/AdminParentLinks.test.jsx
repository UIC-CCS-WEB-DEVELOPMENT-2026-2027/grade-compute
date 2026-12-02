// @vitest-environment jsdom
// Parent links and the activity log for the administrator (spec/roles/admin.md
// §8, §9, T-JM-75): approving and rejecting a waiting request, removing a link
// from an account, and the log's filters.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { AdminAccount } from "./AdminAccount";
import { AdminActivity } from "./AdminActivity";
import { AdminParentLinks } from "./AdminParentLinks";

setupBrowserTests();

const WAITING = {
    id: 4,
    status: "pending",
    method: "details",
    relationship: "Mother",
    parent: { id: 8, name: "Rosa Ang", email: "rosa@family.test" },
    student: {
        id: 3,
        name: "Ysa Ang",
        email: "ysa@student.edu",
        studentNumber: "2026-00123",
        programSection: "BSIT-2A",
    },
    requestedAt: "2026-11-10T02:00:00.000000Z",
    note: null,
    decidedBy: null,
    decidedAt: null,
};
const page = (items) => ({
    data: items,
    meta: { current_page: 1, last_page: 1, total: items.length },
});

async function renderAt(path, routes) {
    const server = fakeApi({
        "GET /user": () => ({ data: { ...TEST_STUDENT, id: 1, role: "admin" } }),
        "GET /admin/summary": () => ({ data: {} }),
        ...routes,
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter initialEntries={[path]}>
            <RequireRole roles={["admin"]}>
                <Routes>
                    <Route path="/admin/parent-links" element={<AdminParentLinks />} />
                    <Route path="/admin/activity" element={<AdminActivity />} />
                    <Route path="/admin/accounts/:userId" element={<AdminAccount />} />
                </Routes>
            </RequireRole>
        </MemoryRouter>,
    );
    return server;
}

describe("AdminParentLinks", () => {
    it("shows each request's details, and approves it", async () => {
        let links = [WAITING];
        const server = await renderAt("/admin/parent-links", {
            "GET /admin/parent-links": () => page(links),
            "POST /admin/parent-links/:id/approve": () => {
                links = [{ ...WAITING, status: "approved", decidedBy: "Ada Admin" }];
                return { data: links[0] };
            },
        });
        expect(
            await screen.findByText(
                /rosa@family.test · asked Nov 10, 2026 with the guardian details/,
            ),
        ).toBeTruthy();
        expect(screen.getByText(/2026-00123 · BSIT-2A/)).toBeTruthy();

        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Approve Rosa Ang for Ysa Ang" }));
        });
        expect(server.callsTo("POST", "/admin/parent-links/4/approve")).toHaveLength(1);
        expect(
            await screen.findByText("Rosa Ang can now follow Ysa Ang's official grades."),
        ).toBeTruthy();
    });

    it("rejects a request with a note for the parent", async () => {
        const server = await renderAt("/admin/parent-links", {
            "GET /admin/parent-links": () => page([WAITING]),
            "POST /admin/parent-links/:id/reject": ({ body }) => ({
                data: { ...WAITING, status: "rejected", note: body.note },
            }),
        });
        fireEvent.click(await screen.findByRole("button", { name: "Reject Rosa Ang for Ysa Ang" }));
        const dialog = await screen.findByRole("dialog");
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Reject request" }));
        });
        expect(within(dialog).getByText("Write a note for the parent.")).toBeTruthy();
        fireEvent.change(within(dialog).getByLabelText("Note for the parent"), {
            target: { value: "Not on the enrolment form." },
        });
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Reject request" }));
        });
        expect(server.callsTo("POST", "/admin/parent-links/4/reject")[0].body).toEqual({
            note: "Not on the enrolment form.",
        });
        expect(await screen.findByText("Rosa Ang's request was rejected.")).toBeTruthy();
    });
});

describe("AdminAccount's parent links", () => {
    it("removes a link after a confirmation", async () => {
        let links = [
            {
                id: 4,
                relationship: "Mother",
                status: "approved",
                otherId: 8,
                otherName: "Rosa Ang",
                createdAt: "2026-11-10T02:00:00.000000Z",
            },
        ];
        const server = await renderAt("/admin/accounts/3", {
            "GET /admin/users/:id": () => ({
                data: {
                    id: 3,
                    name: "Ysa Ang",
                    email: "ysa@student.edu",
                    role: "student",
                    status: "active",
                    registeredAt: "2026-11-10T02:00:00.000000Z",
                    parentLinks: links,
                },
            }),
            "DELETE /admin/parent-links/:id": () => {
                links = [];
                return { status: 204 };
            },
        });
        fireEvent.click(
            await screen.findByRole("button", { name: "Remove the link with Rosa Ang" }),
        );
        const dialog = await screen.findByRole("alertdialog");
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Remove link" }));
        });
        expect(server.callsTo("DELETE", "/admin/parent-links/4")).toHaveLength(1);
        expect(await screen.findByText("The link with Rosa Ang was removed.")).toBeTruthy();
        expect(await screen.findByText("No parent links.")).toBeTruthy();
    });
});

describe("AdminActivity", () => {
    it("lists entries newest first and filters them", async () => {
        const server = await renderAt("/admin/activity?action=subject.updated", {
            "GET /admin/users": () => page([{ id: 1, name: "Ada Admin" }]),
            "GET /admin/audit-logs": () =>
                page([
                    {
                        id: 9,
                        at: "2026-11-11T01:30:00.000000Z",
                        adminId: 1,
                        adminName: "Ada Admin",
                        action: "subject.updated",
                        subjectType: "subject",
                        subjectId: 5,
                        summary:
                            "Changed the subject IT101 Web Developmnet to IT101 Web Development.",
                    },
                ]),
        });
        expect(
            await screen.findByText(
                "Changed the subject IT101 Web Developmnet to IT101 Web Development.",
            ),
        ).toBeTruthy();
        expect(
            screen.getByText("Edited a subject · Ada Admin · Nov 11, 2026, 9:30 AM"),
        ).toBeTruthy();
        expect(server.callsTo("GET", "/admin/audit-logs")[0].query).toEqual({
            action: "subject.updated",
            page: 1,
        });

        await act(async () => {
            fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-11-10" } });
        });
        expect(server.callsTo("GET", "/admin/audit-logs").at(-1).query).toEqual({
            action: "subject.updated",
            from: "2026-11-10",
            page: 1,
        });
    });
});
