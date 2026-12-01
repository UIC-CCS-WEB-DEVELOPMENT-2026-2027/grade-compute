// A professor's class form (spec/roles/professor.md §2, T-JM-65): the browser's
// checks with the API's words, the semesters to choose from, and what an edit
// changed.
import { describe, expect, it } from "vitest";
import { getChangedClassFields, getSemesterChoices, validateClassFields } from "./classes.js";

const VALUES = {
    subjectCode: "qa203 ",
    subjectName: " Web Development",
    programSection: "BSIT-2A",
    semester: "first",
    academicYear: "2026-2027",
    units: "3",
    computationRuleId: 7,
};

describe("validateClassFields", () => {
    it("cleans a valid form into the API's fields", () => {
        expect(validateClassFields(VALUES)).toEqual({
            ok: true,
            errors: {},
            fields: { ...VALUES, subjectCode: "QA203", subjectName: "Web Development", units: 3 },
        });
    });

    it("explains each field it refuses, with the API's words", () => {
        expect(
            validateClassFields({
                ...VALUES,
                subjectCode: "",
                subjectName: "x".repeat(101),
                programSection: " ",
                academicYear: "2026-2028",
                units: "2.5",
                computationRuleId: "",
            }).errors,
        ).toEqual({
            subjectCode: "Please enter the subject code.",
            subjectName: "Use 100 characters or fewer.",
            programSection: "Please enter the section.",
            academicYear: "Enter the academic year as two years in a row, for example 2026-2027.",
            units: "Units must be a whole number from 1 to 10.",
            computationRuleId: "Please choose a grading rule.",
        });
        expect(validateClassFields({ ...VALUES, units: "11" }).errors).toEqual({
            units: "Units must be a whole number from 1 to 10.",
        });
    });
});

describe("getSemesterChoices", () => {
    it("lists this academic year's semesters and the next one's, the current first", () => {
        const choices = getSemesterChoices({ semester: "second", academicYear: "2026-2027" });
        expect(choices.map((choice) => choice.id)).toEqual([
            "second-2026-2027",
            "first-2026-2027",
            "summer-2026-2027",
            "first-2027-2028",
            "second-2027-2028",
            "summer-2027-2028",
        ]);
        expect(choices[0].label).toBe("Second Semester 2026–2027");
    });
});

describe("getChangedClassFields", () => {
    it("keeps only what changed", () => {
        const loaded = {
            subjectCode: "QA203",
            subjectName: "Web Development",
            programSection: "BSIT-2A",
            semester: "first",
            academicYear: "2026-2027",
            units: 3,
            rule: { id: 7 },
        };
        expect(
            getChangedClassFields(loaded, {
                ...VALUES,
                subjectCode: "QA203",
                subjectName: "Web Development",
                units: 4,
                computationRuleId: 9,
            }),
        ).toEqual({ units: 4, computationRuleId: 9 });
    });
});
