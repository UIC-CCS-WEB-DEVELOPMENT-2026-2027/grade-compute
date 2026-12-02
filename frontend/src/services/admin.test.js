// @vitest-environment jsdom
// The administrator's calls (spec/api.md §5.8).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import {
    approveParentLink,
    approveProfessor,
    createAdministrator,
    fetchAdminClass,
    fetchAdminClasses,
    fetchAdminSubjects,
    fetchAdminSummary,
    fetchAdminUser,
    fetchAuditLogs,
    fetchParentLinkRequests,
    fetchAdminUsers,
    fetchVerificationRequests,
    proposeLink,
    rejectParentLink,
    rejectProfessor,
    rejectVerificationRequest,
    removeParentLink,
    setAccountStatus,
    setTemporaryPassword,
    updateSubject,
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

    it("reads an account, changes its status, sets a password, creates an admin (T-JM-73)", async () => {
        const server = fakeApi({
            "GET /admin/users/:id": () => ({ data: { id: 3, parentLinks: [] } }),
            "PATCH /admin/users/:id": () => ({ data: { id: 3, status: "deactivated" } }),
            "PUT /admin/users/:id/temporary-password": () => ({ status: 204 }),
            "POST /admin/users": () => ({ status: 201, data: { data: { id: 9 } } }),
        });

        expect((await fetchAdminUser(3)).parentLinks).toEqual([]);
        expect((await setAccountStatus(3, "deactivated")).status).toBe("deactivated");
        await setTemporaryPassword(3, "Temp#2026");
        expect((await createAdministrator({ name: "Ben" })).id).toBe(9);
        expect(server.callsTo("PATCH", "/admin/users/3")[0].body).toEqual({
            status: "deactivated",
        });
        expect(server.callsTo("PUT", "/admin/users/3/temporary-password")[0].body).toEqual({
            password: "Temp#2026",
        });
    });

    it("reads a class and the subjects, and edits a subject (T-JM-74)", async () => {
        const server = fakeApi({
            "GET /admin/classes/:id": () => ({ data: { id: 12, roster: [] } }),
            "GET /admin/subjects": () => ({
                data: [{ id: 5 }],
                meta: { current_page: 1, last_page: 1, total: 1 },
            }),
            "PATCH /admin/subjects/:id": ({ body }) => ({ data: { id: 5, ...body } }),
        });

        expect((await fetchAdminClass(12)).roster).toEqual([]);
        expect((await fetchAdminSubjects({ search: "IT" })).items).toEqual([{ id: 5 }]);
        expect((await updateSubject(5, { subjectName: "Web" })).subjectName).toBe("Web");
        expect(server.callsTo("GET", "/admin/subjects")[0].query).toEqual({ search: "IT" });
    });

    it("decides and removes parent links, and reads the activity log (T-JM-75)", async () => {
        const page = { data: [{ id: 4 }], meta: { current_page: 1, last_page: 1, total: 1 } };
        const server = fakeApi({
            "GET /admin/parent-links": () => page,
            "GET /admin/audit-logs": () => page,
            "POST /admin/parent-links/:id/approve": () => ({ data: { id: 4, status: "approved" } }),
            "POST /admin/parent-links/:id/reject": () => ({ data: { id: 4, status: "rejected" } }),
            "DELETE /admin/parent-links/:id": () => ({ status: 204 }),
        });

        expect((await fetchParentLinkRequests({ status: "pending" })).items).toEqual([{ id: 4 }]);
        expect((await approveParentLink(4)).status).toBe("approved");
        expect((await rejectParentLink(4, "No.")).status).toBe("rejected");
        await removeParentLink(4);
        expect((await fetchAuditLogs({ action: "user.created" })).total).toBe(1);
        expect(server.callsTo("POST", "/admin/parent-links/4/reject")[0].body).toEqual({
            note: "No.",
        });
        expect(server.callsTo("DELETE", "/admin/parent-links/4")).toHaveLength(1);
        expect(server.callsTo("GET", "/admin/audit-logs")[0].query).toEqual({
            action: "user.created",
        });
    });
});
