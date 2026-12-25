// @vitest-environment jsdom
// A professor's classes through the API (spec/api.md §5.6, T-JM-65).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import {
    allowToRejoin,
    createClass,
    deleteClass,
    fetchAttendance,
    fetchClass,
    fetchClassScoreChanges,
    fetchClasses,
    fetchFormerStudents,
    fetchRoster,
    makeJoinCode,
    removeStudent,
    saveRecord,
    turnOffJoinCode,
    updateClass,
} from "./classes.js";

const CLASS = { id: 4, subjectCode: "QA203", joinCode: "ABCD2345", updatedAt: "t1" };

describe("classes service", () => {
    it("reads a semester's classes and one class", async () => {
        const server = fakeApi({
            "GET /classes": () => ({ data: [CLASS] }),
            "GET /classes/:id": () => ({ data: CLASS }),
        });

        expect(await fetchClasses({ semester: "first", academicYear: "2026-2027" })).toEqual([
            CLASS,
        ]);
        expect(server.callsTo("GET", "/classes")[0].query).toEqual({
            semester: "first",
            academicYear: "2026-2027",
        });
        expect(await fetchClass(4)).toEqual(CLASS);
    });

    it("creates, edits with updatedAt, and deletes a class", async () => {
        const server = fakeApi({
            "POST /classes": ({ body }) => ({ status: 201, data: { data: { ...CLASS, ...body } } }),
            "PATCH /classes/:id": ({ body }) => ({ data: { ...CLASS, ...body } }),
            "DELETE /classes/:id": () => ({ status: 204 }),
        });

        expect((await createClass({ subjectCode: "QA203", units: 3 })).units).toBe(3);
        await updateClass(4, { units: 4 }, "t1");
        expect(server.callsTo("PATCH", "/classes/4")[0].body).toEqual({
            units: 4,
            updatedAt: "t1",
        });
        await deleteClass(4);
        expect(server.callsTo("DELETE", "/classes/4")).toHaveLength(1);
    });

    it("makes a new join code and turns joining off", async () => {
        fakeApi({
            "POST /classes/:id/join-code": () => ({ data: { ...CLASS, joinCode: "WXYZ6789" } }),
            "DELETE /classes/:id/join-code": () => ({ status: 204 }),
        });

        expect((await makeJoinCode(4)).joinCode).toBe("WXYZ6789");
        await expect(turnOffJoinCode(4)).resolves.toBeUndefined();
    });

    it("reads the roster and removes a student (T-JM-66)", async () => {
        const server = fakeApi({
            "GET /classes/:id/students": () => ({ data: [{ id: 1, name: "Ana" }] }),
            "DELETE /classes/:id/students/:studentId": () => ({ status: 204 }),
        });

        expect(await fetchRoster(4)).toEqual([{ id: 1, name: "Ana" }]);
        await removeStudent(4, 101);
        expect(server.callsTo("DELETE", "/classes/4/students/101")).toHaveLength(1);
    });

    it("reads the former students and allows one to rejoin (T-JM-161)", async () => {
        const former = { students: [{ id: 1 }], deletedAccounts: ["2026-11-10T02:00:00Z"] };
        const server = fakeApi({
            "GET /classes/:id/former-students": () => ({ data: former }),
            "POST /classes/:id/former-students/:studentId/allow": () => ({ data: {} }),
        });

        expect(await fetchFormerStudents(4)).toEqual(former);
        await allowToRejoin(4, 101);
        expect(server.callsTo("POST", "/classes/4/former-students/101/allow")).toHaveLength(1);
    });

    it("saves the class record, deletions included, and reads the score changes (T-JM-86, T-JM-96)", async () => {
        const saved = { tasks: [{ id: 9, key: "new-1" }], scores: [], deletedTasks: [8] };
        const server = fakeApi({
            "PUT /classes/:id/record": () => ({ data: saved }),
            "GET /classes/:id/score-changes": () => ({ data: [{ id: 1 }] }),
        });

        const payload = {
            tasks: [{ id: null, key: "new-1", title: "Lab 1" }],
            deletedTasks: [{ id: 8, updatedAt: "t1" }],
            scores: [{ taskId: "new-1", enrolmentId: 1, officialScore: "4", updatedAt: null }],
        };
        expect(await saveRecord(4, payload)).toEqual(saved);
        expect(server.callsTo("PUT", "/classes/4/record")[0].body).toEqual(payload);
        expect(await fetchClassScoreChanges(4)).toEqual([{ id: 1 }]);
    });

    it("reads attendance (T-JM-69, T-JM-87)", async () => {
        fakeApi({ "GET /classes/:id/attendance": () => ({ data: [] }) });

        expect(await fetchAttendance(4)).toEqual([]);
    });
});
