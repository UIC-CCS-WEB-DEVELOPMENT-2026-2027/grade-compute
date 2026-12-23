// @vitest-environment jsdom
// The student's subjects through the API (spec/api.md §5.3).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import {
    acceptLink,
    declineLink,
    fetchMyAttendance,
    fetchScoreChanges,
    joinClass,
    previewJoin,
} from "./enrolments.js";

const PREVIEW = {
    classId: 7,
    subjectCode: "IT101",
    subjectName: "Intro to Computing",
    professorName: "Prof. Maria Santos",
    programSection: "BSIT-2A",
    semester: "first",
    academicYear: "2026-2027",
    ruleName: "Lecture rule",
    tasks: [],
    ownSubjects: [],
};

describe("previewJoin", () => {
    it("reads the class a join code opens", async () => {
        const server = fakeApi({ "GET /classes/join/:code": () => ({ data: PREVIEW }) });

        await expect(previewJoin("AB12CD34")).resolves.toEqual(PREVIEW);
        expect(server.calls.at(-1).params.code).toBe("AB12CD34");
    });

    it("keeps a typed code inside its own path segment", async () => {
        const server = fakeApi({ "GET /classes/join/:code": () => ({ data: PREVIEW }) });

        await previewJoin("AB/12");
        expect(server.calls.at(-1).url).toBe("/classes/join/AB%2F12");
    });

    it("passes on the API's refusal", async () => {
        fakeApi({
            "GET /classes/join/:code": () => ({
                status: 404,
                data: { message: "This code isn't valid. Ask your professor for a new one." },
            }),
        });

        await expect(previewJoin("NOPE1234")).rejects.toMatchObject({
            response: { status: 404 },
        });
    });
});

describe("joinClass", () => {
    it("joins with the code alone", async () => {
        const server = fakeApi({
            "POST /enrolments/join": () => ({ status: 201, data: { data: { id: 55 } } }),
        });

        await expect(joinClass({ joinCode: "AB12CD34" })).resolves.toEqual({ id: 55 });
        expect(server.callsTo("POST", "/enrolments/join")[0].body).toEqual({
            joinCode: "AB12CD34",
        });
    });

    it("sends the subject to link when the student confirms a link", async () => {
        const server = fakeApi({
            "POST /enrolments/join": () => ({ status: 201, data: { data: { id: 56 } } }),
        });

        const outcomes = [{ ownTaskId: 1, action: "keep", taskId: null }];
        await joinClass({ joinCode: "AB12CD34", linkEnrolmentId: 101, outcomes });
        expect(server.callsTo("POST", "/enrolments/join")[0].body).toEqual({
            joinCode: "AB12CD34",
            linkEnrolmentId: 101,
            outcomes,
        });
    });
});

describe("acceptLink", () => {
    it("links the subject to the proposed class and returns the new record", async () => {
        const server = fakeApi({
            "POST /verification-requests/:id/accept-link": () => ({ data: { id: 57 } }),
        });

        await expect(acceptLink(12)).resolves.toEqual({ id: 57 });
        expect(server.callsTo("POST", "/verification-requests/12/accept-link")).toHaveLength(1);
    });
});

describe("declineLink", () => {
    it("sends the request back to the waiting list", async () => {
        const server = fakeApi({
            "POST /verification-requests/:id/decline-link": () => ({
                data: { id: 12, status: "pending", note: null, proposedClassId: null },
            }),
        });

        await expect(declineLink(12)).resolves.toMatchObject({ status: "pending" });
        expect(server.callsTo("POST", "/verification-requests/12/decline-link")).toHaveLength(1);
    });

    it("passes on a request that no longer waits for an answer", async () => {
        fakeApi({
            "POST /verification-requests/:id/decline-link": () => ({
                status: 409,
                data: { message: "This link is no longer waiting for your answer." },
            }),
        });

        await expect(declineLink(12)).rejects.toMatchObject({ response: { status: 409 } });
    });
});

describe("fetchScoreChanges", () => {
    it("reads the history of the official scores in one enrolment", async () => {
        const change = {
            id: 3,
            taskId: 40,
            taskTitle: "AT 1",
            oldScore: 18,
            newScore: 16,
            changedBy: "Prof. Maria Santos",
            changedAt: "2026-11-10T02:00:00.000000Z",
            reason: "Rechecked item 4.",
        };
        const server = fakeApi({ "GET /enrolments/:id/score-changes": () => ({ data: [change] }) });

        await expect(fetchScoreChanges(101)).resolves.toEqual([change]);
        expect(server.callsTo("GET", "/enrolments/101/score-changes")).toHaveLength(1);
    });
});

describe("fetchMyAttendance (T-JM-69)", () => {
    it("reads the student's own attendance", async () => {
        const attendance = { settings: null, sessions: [] };
        fakeApi({ "GET /enrolments/:id/attendance": () => ({ data: attendance }) });
        await expect(fetchMyAttendance(101)).resolves.toEqual(attendance);
    });
});
