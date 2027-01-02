// @vitest-environment jsdom
// The student's subjects through the API (spec/api.md §5.3).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import {
    changeRule,
    fetchMyAttendance,
    fetchScoreChanges,
    joinClass,
    placeHiddenTasks,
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

describe("placeHiddenTasks (T-JM-147)", () => {
    it("sends where each task goes, and reads the record", async () => {
        const record = { id: 101, rule: null };
        const server = fakeApi({ "POST /enrolments/:id/hidden-tasks": () => ({ data: record }) });
        const outcomes = [{ ownTaskId: 4, action: "move", taskId: null }];

        await expect(placeHiddenTasks(101, outcomes)).resolves.toEqual(record);
        expect(server.callsTo("POST", "/enrolments/101/hidden-tasks")[0].body).toEqual({
            outcomes,
        });
    });
});

describe("changeRule (T-JM-191)", () => {
    it("sends the rule and where the tasks go, and reads the record", async () => {
        const record = { id: 101, rule: null };
        const server = fakeApi({ "PATCH /enrolments/:id/rule": () => ({ data: record }) });
        const change = { computationRuleId: 9, moves: { AT: "ww", Exam: null } };

        await expect(changeRule(101, change)).resolves.toEqual(record);
        expect(server.callsTo("PATCH", "/enrolments/101/rule")[0].body).toEqual(change);
    });
});
