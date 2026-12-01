// @vitest-environment jsdom
// The student's subjects through the API (spec/api.md §5.3).
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import { joinClass, previewJoin } from "./enrolments.js";

const PREVIEW = {
    classId: 7,
    subjectCode: "IT101",
    subjectName: "Intro to Computing",
    professorName: "Prof. Maria Santos",
    programSection: "BSIT-2A",
    semester: "first",
    academicYear: "2026-2027",
    ruleName: "Lecture rule",
    linksEnrolmentId: null,
    linkChanges: null,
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

        await joinClass({ joinCode: "AB12CD34", linkEnrolmentId: 101 });
        expect(server.callsTo("POST", "/enrolments/join")[0].body).toEqual({
            joinCode: "AB12CD34",
            linkEnrolmentId: 101,
        });
    });
});
