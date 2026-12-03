import { describe, expect, it } from "vitest";
import {
    getProfessorFooter,
    getProfessorRow,
    getStudentResult,
    isEntryInvalid,
    PROFESSOR_EXAMPLE,
    readEntry,
    STUDENT_EXAMPLE,
} from "./tryIt";

const criteria = (...rows) =>
    rows.map(([weight, score], index) => ({ id: `c${index}`, name: `C${index}`, weight, score }));

describe("readEntry and isEntryInvalid", () => {
    it("reads a number in range, and treats blank, text and out-of-range values as none", () => {
        expect(readEntry(" 88 ", 0, 100)).toBe(88);
        expect(readEntry("", 0, 100)).toBeNull();
        expect(readEntry("abc", 0, 100)).toBeNull();
        expect(readEntry("101", 0, 100)).toBeNull();
        expect(readEntry("-1", 0, 100)).toBeNull();
    });

    it("marks only typed values that can't count as invalid", () => {
        expect(isEntryInvalid("", 0, 100)).toBe(false);
        expect(isEntryInvalid("  ", 0, 100)).toBe(false);
        expect(isEntryInvalid("50", 0, 100)).toBe(false);
        expect(isEntryInvalid("150", 0, 100)).toBe(true);
        expect(isEntryInvalid("x", 0, 100)).toBe(true);
    });
});

describe("getStudentResult", () => {
    it("works out the example: 89.6 so far, 90.4 needed on the major exam", () => {
        const result = getStudentResult(STUDENT_EXAMPLE.criteria, STUDENT_EXAMPLE.target);
        expect(result.gradeSoFar).toBeCloseTo(89.6, 10);
        expect(result).toMatchObject({ status: "required", required: 90.4 });
    });

    it("rounds the needed average up to 2 decimals", () => {
        // (90·3 − 80) / 2 = 95 exactly
        expect(getStudentResult(criteria(["1", "80"], ["2", ""]), "90").required).toBe(95);
        // (90.1·4 − 90) / 3 = 90.1333… → 90.14
        expect(getStudentResult(criteria(["1", "90"], ["3", ""]), "90.1").required).toBe(90.14);
    });

    it("says when the target is already reached or out of reach", () => {
        expect(getStudentResult(criteria(["50", "100"], ["50", ""]), "50")).toMatchObject({
            status: "reached",
            required: null,
        });
        expect(getStudentResult(criteria(["50", "40"], ["50", ""]), "90")).toMatchObject({
            status: "impossible",
            required: null,
        });
    });

    it("needs exactly 100 when 100 is just enough", () => {
        expect(getStudentResult(criteria(["50", "80"], ["50", ""]), "90")).toMatchObject({
            status: "required",
            required: 100,
        });
    });

    it("needs the target itself when nothing is scored yet", () => {
        const result = getStudentResult(criteria(["30", ""], ["70", ""]), "85");
        expect(result).toEqual({ gradeSoFar: null, status: "required", required: 85 });
    });

    it("has nothing to work out with no blank criterion or no target", () => {
        const full = getStudentResult(criteria(["40", "80"], ["60", "90"]), "90");
        expect(full.gradeSoFar).toBeCloseTo(86, 10);
        expect(full.status).toBe("none");
        expect(getStudentResult(criteria(["40", "80"], ["60", ""]), "").status).toBe("none");
        expect(getStudentResult(criteria(["40", "80"], ["60", ""]), "120").status).toBe("none");
    });

    it("skips criteria with no weight, or a weight that can't count", () => {
        const result = getStudentResult(criteria(["0", "10"], ["50", "80"], ["x", ""]), "90");
        expect(result).toEqual({ gradeSoFar: 80, status: "none", required: null });
    });

    it("leaves out a score that can't count, so its criterion is still to come", () => {
        const result = getStudentResult(criteria(["50", "80"], ["50", "130"]), "90");
        expect(result).toMatchObject({ gradeSoFar: 80, status: "required", required: 100 });
    });
});

describe("the professor's class record", () => {
    it("grades the example as §4 does, at a passing grade of 75", () => {
        const rows = PROFESSOR_EXAMPLE.map(getProfessorRow);
        // A: quizzes mean(90, 85) = 87.5, exam 88 → 0.4·87.5 + 0.6·88
        expect(rows[0].grade).toBeCloseTo(87.8, 10);
        expect(rows[0].status).toBe("passing");
        // B: quizzes mean(60, 50) = 55, exam 60
        expect(rows[1].grade).toBeCloseTo(58, 10);
        expect(rows[1].status).toBe("below");
        // C: no exam yet, so the grade so far is the quizzes'
        expect(rows[2].grade).toBeCloseTo(87.5, 10);
        expect(rows[2].status).toBe("passing");
        expect(getProfessorFooter(rows)).toEqual({ passed: 2, failed: 1, rate: 66.7 });
    });

    it("shows no grade with no score, and leaves out a score above the number of items", () => {
        const blank = getProfessorRow({ scores: { quiz1: "", quiz2: "", exam: "" } });
        expect(blank).toEqual({ grade: null, status: "none" });
        const over = getProfessorRow({ scores: { quiz1: "25", quiz2: "", exam: "50" } });
        expect(over).toEqual({ grade: 100, status: "passing" });
    });

    it("has no pass rate before any grade", () => {
        expect(getProfessorFooter([{ grade: null, status: "none" }])).toEqual({
            passed: 0,
            failed: 0,
            rate: null,
        });
    });
});
