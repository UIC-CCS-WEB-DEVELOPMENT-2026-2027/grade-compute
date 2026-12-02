// A student's attendance in a class (spec/roles/professor.md §10, T-JM-69):
// absences counted with the class's weights, and Active, Consult or Drop at
// its thresholds.
import { describe, expect, it } from "vitest";
import { DEFAULT_ATTENDANCE, getAttendanceSummary } from "./attendance.js";

describe("getAttendanceSummary", () => {
    it("counts 1 per absence and 0.5 per late by default, and is Active up to 3", () => {
        expect(
            getAttendanceSummary(["present", "late", "absent", null, "absent"], DEFAULT_ATTENDANCE),
        ).toEqual({ present: 1, late: 1, absent: 2, unmarked: 1, absences: 2.5, status: "Active" });
    });

    it("is Consult above the first threshold and Drop above the second", () => {
        const absent = (n) => Array(n).fill("absent");
        expect(getAttendanceSummary(absent(3), DEFAULT_ATTENDANCE).status).toBe("Active");
        expect(getAttendanceSummary([...absent(3), "late"], DEFAULT_ATTENDANCE).status).toBe(
            "Consult",
        );
        expect(getAttendanceSummary(absent(6), DEFAULT_ATTENDANCE).status).toBe("Consult");
        expect(getAttendanceSummary(absent(7), DEFAULT_ATTENDANCE).status).toBe("Drop");
    });

    it("uses the class's own weights and thresholds", () => {
        const settings = { absentWeight: 2, lateWeight: 1, consultAfter: 1, dropAfter: 4 };
        expect(getAttendanceSummary(["absent", "late"], settings)).toMatchObject({
            absences: 3,
            status: "Consult",
        });
    });
});
