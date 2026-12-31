// @vitest-environment jsdom
// The parent's calls (spec/api.md §5.7, T-JM-76).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { fetchStudentSubjects, requestParentLink, stopWeeklyEmails } from "./parent.js";

describe("parent service (T-JM-76)", () => {
    it("sends a request and returns it", async () => {
        const server = fakeApi({
            "POST /parent-links": () => ({ status: 201, data: { data: { id: 4 } } }),
        });

        expect(await requestParentLink({ relationship: "Mother", code: "ABCD2345" })).toEqual({
            id: 4,
        });
        expect(server.callsTo("POST", "/parent-links")[0].body).toEqual({
            relationship: "Mother",
            code: "ABCD2345",
        });
    });

    it("stops the weekly emails without an account, and never signs anyone out", async () => {
        const server = fakeApi({ "POST /parent-emails/stop": () => ({ status: 204 }) });
        await stopWeeklyEmails("5-abc");
        const [call] = server.callsTo("POST", "/parent-emails/stop");
        expect(call.body).toEqual({ token: "5-abc" });
        expect(call.config.skipSessionRedirect).toBe(true);
    });

    it("reads a linked student's subjects for a semester", async () => {
        const server = fakeApi({
            "GET /parent/students/:id/enrolments": () => ({ data: [{ id: 7 }] }),
        });

        expect(
            await fetchStudentSubjects(3, { semester: "first", academicYear: "2026-2027" }),
        ).toEqual([{ id: 7 }]);
        expect(server.callsTo("GET", "/parent/students/3/enrolments")[0].query).toEqual({
            semester: "first",
            academicYear: "2026-2027",
        });
    });
});
