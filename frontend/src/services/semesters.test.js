// @vitest-environment jsdom
// Semesters between the API's words and the screens' words.
import { describe, expect, it } from "vitest";
import { fakeApi } from "@/test/api";
import {
    SEMESTER_KEYS,
    fetchCurrentSemester,
    fetchStudentSemesters,
    formatAcademicYear,
    getSemesterName,
    parseSemesterId,
    toSemesterId,
} from "./semesters.js";

describe("semester names", () => {
    it("names each semester the API sends", () => {
        expect(SEMESTER_KEYS.map(getSemesterName)).toEqual([
            "First Semester",
            "Second Semester",
            "Summer",
        ]);
    });

    it("writes the academic year with an en dash", () => {
        expect(formatAcademicYear("2026-2027")).toBe("2026–2027");
    });
});

describe("semester ids", () => {
    it("round-trips a semester through its id", () => {
        const semester = { semester: "summer", academicYear: "2025-2026" };
        expect(toSemesterId(semester)).toBe("summer-2025-2026");
        expect(parseSemesterId("summer-2025-2026")).toEqual(semester);
    });

    it("rejects anything that isn't a semester id", () => {
        expect(parseSemesterId("first")).toBeNull();
        expect(parseSemesterId("autumn-2026-2027")).toBeNull();
        expect(parseSemesterId(undefined)).toBeNull();
    });
});

describe("fetchCurrentSemester", () => {
    it("reads the current semester from the API", async () => {
        fakeApi({
            "GET /semesters/current": () => ({
                data: { semester: "first", academicYear: "2026-2027" },
            }),
        });
        await expect(fetchCurrentSemester()).resolves.toEqual({
            semester: "first",
            academicYear: "2026-2027",
        });
    });
});

describe("fetchStudentSemesters", () => {
    it("reads the student's semesters from the API", async () => {
        const semesters = [
            { semester: "first", academicYear: "2026-2027", isCurrent: true },
            { semester: "summer", academicYear: "2025-2026", isCurrent: false },
        ];
        fakeApi({ "GET /enrolments/semesters": () => ({ data: semesters }) });
        await expect(fetchStudentSemesters()).resolves.toEqual(semesters);
    });
});
