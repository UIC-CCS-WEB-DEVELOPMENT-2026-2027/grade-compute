// @vitest-environment jsdom
// A professor's classes through the API (spec/api.md §5.6, T-JM-65).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import {
    addSession,
    addStudent,
    createClass,
    createTask,
    deleteClass,
    deleteSession,
    deleteTask,
    fetchAttendance,
    fetchClass,
    fetchClassScoreChanges,
    fetchClasses,
    fetchRoster,
    makeJoinCode,
    removeStudent,
    saveMarks,
    saveOfficialScores,
    turnOffJoinCode,
    updateClass,
    updateTask,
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

    it("reads the roster, adds a student by email and removes one (T-JM-66)", async () => {
        const server = fakeApi({
            "GET /classes/:id/students": () => ({ data: [{ id: 1, name: "Ana" }] }),
            "POST /classes/:id/students": ({ body }) => ({
                status: 201,
                data: { data: { id: 2, email: body.email } },
            }),
            "DELETE /classes/:id/students/:studentId": () => ({ status: 204 }),
        });

        expect(await fetchRoster(4)).toEqual([{ id: 1, name: "Ana" }]);
        expect((await addStudent(4, "ben@student.edu")).email).toBe("ben@student.edu");
        await removeStudent(4, 101);
        expect(server.callsTo("DELETE", "/classes/4/students/101")).toHaveLength(1);
    });

    it("adds, edits and deletes tasks, saves official scores and reads their changes (T-JM-67)", async () => {
        const server = fakeApi({
            "POST /classes/:id/tasks": ({ body }) => ({
                status: 201,
                data: { data: { id: 9, ...body } },
            }),
            "PATCH /tasks/:id": ({ body }) => ({ data: { id: 9, ...body } }),
            "DELETE /tasks/:id": () => ({ status: 204 }),
            "PUT /classes/:id/official-scores": ({ body }) => ({ data: body.entries }),
            "GET /classes/:id/score-changes": () => ({ data: [{ id: 1 }] }),
        });

        expect((await createTask(4, { title: "Lab 1" })).id).toBe(9);
        await updateTask(9, { maxScore: 60 }, "t1");
        expect(server.callsTo("PATCH", "/tasks/9")[0].body).toEqual({
            maxScore: 60,
            updatedAt: "t1",
        });
        await deleteTask(9);
        const entries = [{ taskId: 9, enrolmentId: 1, officialScore: "4", updatedAt: null }];
        expect(await saveOfficialScores(4, entries)).toEqual(entries);
        expect(await fetchClassScoreChanges(4)).toEqual([{ id: 1 }]);
    });

    it("reads attendance, adds and deletes a session and saves its marks (T-JM-69)", async () => {
        const server = fakeApi({
            "GET /classes/:id/attendance": () => ({ data: [] }),
            "POST /classes/:id/sessions": ({ body }) => ({
                status: 201,
                data: { data: { id: 3, ...body } },
            }),
            "DELETE /class-sessions/:id": () => ({ status: 204 }),
            "PUT /class-sessions/:id/marks": ({ body }) => ({ data: { id: 3, marks: body.marks } }),
        });

        expect(await fetchAttendance(4)).toEqual([]);
        expect((await addSession(4, "2026-11-10")).heldOn).toBe("2026-11-10");
        await saveMarks(3, [{ enrolmentId: 1, status: "late" }]);
        await deleteSession(3);
        expect(server.callsTo("DELETE", "/class-sessions/3")).toHaveLength(1);
    });
});
