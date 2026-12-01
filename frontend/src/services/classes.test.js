// @vitest-environment jsdom
// A professor's classes through the API (spec/api.md §5.6, T-JM-65).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import {
    createClass,
    deleteClass,
    fetchClass,
    fetchClasses,
    makeJoinCode,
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
});
