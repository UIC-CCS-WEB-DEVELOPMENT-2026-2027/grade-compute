// @vitest-environment jsdom
// The administrator's calls (spec/api.md §5.8).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import {
    approveProfessor,
    fetchAdminClasses,
    fetchAdminSummary,
    fetchAdminUsers,
    fetchVerificationRequests,
    proposeLink,
    rejectProfessor,
    rejectVerificationRequest,
} from "./admin.js";

describe("admin service (T-JM-71)", () => {
    it("reads the summary and a page of accounts with its filters", async () => {
        const server = fakeApi({
            "GET /admin/summary": () => ({ data: { waitingProfessors: 2 } }),
            "GET /admin/users": () => ({
                data: [{ id: 1 }],
                meta: { current_page: 2, last_page: 3, total: 51 },
            }),
        });

        expect((await fetchAdminSummary()).waitingProfessors).toBe(2);
        expect(await fetchAdminUsers({ role: "professor", page: 2 })).toEqual({
            items: [{ id: 1 }],
            page: 2,
            lastPage: 3,
            total: 51,
        });
        expect(server.callsTo("GET", "/admin/users")[0].query).toEqual({
            role: "professor",
            page: 2,
        });
    });

    it("approves and rejects a professor", async () => {
        const server = fakeApi({
            "POST /admin/users/:id/approve": () => ({ data: { id: 5, status: "active" } }),
            "POST /admin/users/:id/reject": () => ({ data: { id: 5, status: "deactivated" } }),
        });

        expect((await approveProfessor(5)).status).toBe("active");
        expect((await rejectProfessor(5)).status).toBe("deactivated");
        expect(server.callsTo("POST", "/admin/users/5/reject")).toHaveLength(1);
    });

    it("lists requests and classes, proposes a link and rejects with a note (T-JM-72)", async () => {
        const page = { data: [{ id: 7 }], meta: { current_page: 1, last_page: 1, total: 1 } };
        const server = fakeApi({
            "GET /admin/verification-requests": () => page,
            "GET /admin/classes": () => page,
            "POST /admin/verification-requests/:id/propose-link": () => ({
                data: { id: 7, status: "link_proposed" },
            }),
            "POST /admin/verification-requests/:id/reject": () => ({
                data: { id: 7, status: "rejected" },
            }),
        });

        expect((await fetchVerificationRequests({ status: "pending" })).items).toEqual([{ id: 7 }]);
        expect((await fetchAdminClasses({ kind: "professor", search: "IT101" })).total).toBe(1);
        expect((await proposeLink(7, 12)).status).toBe("link_proposed");
        expect((await rejectVerificationRequest(7, "No such section.")).status).toBe("rejected");
        expect(server.callsTo("GET", "/admin/classes")[0].query).toEqual({
            kind: "professor",
            search: "IT101",
        });
        expect(
            server.callsTo("POST", "/admin/verification-requests/7/propose-link")[0].body,
        ).toEqual({ classId: 12 });
        expect(server.callsTo("POST", "/admin/verification-requests/7/reject")[0].body).toEqual({
            note: "No such section.",
        });
    });
});
