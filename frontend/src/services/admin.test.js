// @vitest-environment jsdom
// The administrator's calls (spec/api.md §5.8).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { approveProfessor, fetchAdminSummary, fetchAdminUsers, rejectProfessor } from "./admin.js";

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
});
