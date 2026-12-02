// @vitest-environment jsdom
// Verification requests for the administrator (spec/roles/admin.md §5, T-JM-72):
// the list, linking a waiting request to a professor's class, and rejecting
// one with a note.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { RequireRole } from "@/app/RequireRole";
import { loadSession } from "@/services/auth";
import { TEST_STUDENT, fakeApi } from "@/test/api";
import { setupBrowserTests } from "@/test/browser.js";
import { AdminRequests } from "./AdminRequests";

setupBrowserTests();

const WAITING = {
    id: 7,
    status: "pending",
    student: { id: 3, name: "Ysa Ang", email: "ysa@student.edu" },
    subjectCode: "IT101",
    subjectName: "Web Development",
    programSection: "BSIT-2A",
    professorName: "Prof. Santos",
    requestedAt: "2026-11-10T02:00:00.000000Z",
    note: null,
    proposedClass: null,
    decidedBy: null,
    decidedAt: null,
};
const PROFESSORS_CLASS = {
    id: 12,
    subjectCode: "IT101",
    subjectName: "Web Development",
    programSection: "BSIT-2A",
    professorName: "Maria Santos",
    kind: "professor",
    studentCount: 30,
};

async function renderRequests(routes) {
    let requests = [WAITING];
    const server = fakeApi({
        "GET /user": () => ({ data: { ...TEST_STUDENT, role: "admin" } }),
        "GET /admin/summary": () => ({ data: { waitingRequests: requests.length } }),
        "GET /admin/verification-requests": () => ({
            data: requests,
            meta: { current_page: 1, last_page: 1, total: requests.length },
        }),
        "GET /admin/classes": () => ({
            data: [PROFESSORS_CLASS],
            meta: { current_page: 1, last_page: 1, total: 1 },
        }),
        ...routes((next) => (requests = next)),
    });
    await loadSession({ force: true });
    render(
        <MemoryRouter>
            <RequireRole roles={["admin"]}>
                <AdminRequests />
            </RequireRole>
        </MemoryRouter>,
    );
    return server;
}

describe("AdminRequests", () => {
    it("links a waiting request to a professor's class the administrator found", async () => {
        const server = await renderRequests((setRequests) => ({
            "POST /admin/verification-requests/:id/propose-link": () => {
                const proposed = {
                    ...WAITING,
                    status: "link_proposed",
                    proposedClass: PROFESSORS_CLASS,
                    decidedBy: "Ada Admin",
                    decidedAt: "2026-11-11T02:00:00.000000Z",
                };
                setRequests([proposed]);
                return { data: proposed };
            },
        }));
        expect(
            await screen.findByText(/Ysa Ang · BSIT-2A · professor "Prof. Santos" · Nov 10, 2026/),
        ).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Link Ysa Ang's IT101" }));
        const dialog = await screen.findByRole("dialog");
        const option = await within(dialog).findByRole("radio");
        expect(server.callsTo("GET", "/admin/classes")[0].query).toEqual({
            kind: "professor",
            search: "IT101",
        });

        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Propose link" }));
        });
        expect(within(dialog).getByText("Choose a class.")).toBeTruthy();

        fireEvent.click(option);
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Propose link" }));
        });
        expect(
            server.callsTo("POST", "/admin/verification-requests/7/propose-link")[0].body,
        ).toEqual({ classId: 12 });
        expect(
            await screen.findByText("Link proposed to Ysa Ang. They are asked to confirm it."),
        ).toBeTruthy();
        expect(
            await screen.findByText(/IT101 · BSIT-2A · Maria Santos\. Decided by Ada Admin/),
        ).toBeTruthy();
    });

    it("rejects a request with a note for the student", async () => {
        const server = await renderRequests(() => ({
            "POST /admin/verification-requests/:id/reject": () => ({
                data: { ...WAITING, status: "rejected", note: "No such section." },
            }),
        }));
        fireEvent.click(await screen.findByRole("button", { name: "Reject Ysa Ang's IT101" }));
        const dialog = await screen.findByRole("dialog");

        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Reject request" }));
        });
        expect(within(dialog).getByText("Write a note for the student.")).toBeTruthy();

        fireEvent.change(within(dialog).getByLabelText("Note for the student"), {
            target: { value: "No such section." },
        });
        expect(within(dialog).getByText("16 of 200 characters")).toBeTruthy();
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Reject request" }));
        });
        expect(server.callsTo("POST", "/admin/verification-requests/7/reject")[0].body).toEqual({
            note: "No such section.",
        });
        expect(await screen.findByText("Ysa Ang's IT101 was rejected.")).toBeTruthy();
    });

    it("shows the API's message when a request was already decided", async () => {
        await renderRequests(() => ({
            "POST /admin/verification-requests/:id/reject": () => ({
                status: 409,
                data: { message: "This request is no longer waiting for a decision." },
            }),
        }));
        fireEvent.click(await screen.findByRole("button", { name: "Reject Ysa Ang's IT101" }));
        const dialog = await screen.findByRole("dialog");
        fireEvent.change(within(dialog).getByLabelText("Note for the student"), {
            target: { value: "Too late." },
        });
        await act(async () => {
            fireEvent.click(within(dialog).getByRole("button", { name: "Reject request" }));
        });
        expect(
            await within(dialog).findByText("This request is no longer waiting for a decision."),
        ).toBeTruthy();
    });
});
