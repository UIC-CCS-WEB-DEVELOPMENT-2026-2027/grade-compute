// Find a student in the class record (spec/roles/professor.md §11, T-JM-202).
import { describe, expect, it } from "vitest";
import { findStudents } from "./recordFind.js";

const ROWS = [
    { id: 3, name: "Dela Cruz, Juan" },
    { id: 1, name: "Niño, Ana" },
    { id: 2, name: "Santos, Juan Dela" },
];

describe("finding a student", () => {
    it("finds any part of a name, in the order shown, ignoring capitals and accents", () => {
        expect(findStudents(ROWS, "dela")).toEqual([3, 2]);
        expect(findStudents(ROWS, "DELA cruz")).toEqual([3]);
        expect(findStudents(ROWS, "nino")).toEqual([1]);
        expect(findStudents(ROWS, "NIÑO")).toEqual([1]);
        expect(findStudents(ROWS, "uan")).toEqual([3, 2]);
    });

    it("finds a name typed with an ñ when the record has it without one", () => {
        expect(findStudents([{ id: 9, name: "Nino, Bea" }], "niño")).toEqual([9]);
    });

    it("ignores spaces around and between what's typed", () => {
        expect(findStudents(ROWS, "  dela   cruz ")).toEqual([3]);
    });

    it("finds nobody with no text, or when no name has it", () => {
        expect(findStudents(ROWS, "")).toEqual([]);
        expect(findStudents(ROWS, "   ")).toEqual([]);
        expect(findStudents(ROWS, "reyes")).toEqual([]);
    });
});
