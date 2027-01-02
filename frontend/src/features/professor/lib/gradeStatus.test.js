import { describe, expect, it } from "vitest";
import {
    describeFinalizedTerms,
    getFinalizedTerms,
    getReviewTerms,
    isTermFinalized,
    sayCantChange,
    sayClosed,
    sayNothingSaved,
} from "./gradeStatus";

const CLASS = { gradingPeriods: "three-terms", gradeStatus: "entering" };
const termGrades = (prelim, midterm, finals) => ({
    prelim: { gradeStatus: prelim },
    midterm: { gradeStatus: midterm },
    finals: { gradeStatus: finals },
});

describe("a class's finalized terms (T-JM-211)", () => {
    const mixed = { ...CLASS, termGrades: termGrades("finalized", "under_review", "finalized") };

    it("lists them by the class's own names", () => {
        expect(getFinalizedTerms(mixed)).toEqual([
            { key: "prelim", label: "Term 1" },
            { key: "finals", label: "Term 3" },
        ]);
        expect(isTermFinalized(mixed, "finals")).toBe(true);
        expect(isTermFinalized(mixed, "midterm")).toBe(false);
    });

    it("tells the ones under review apart", () => {
        expect(getReviewTerms(mixed)).toEqual(["midterm"]);
        expect(getReviewTerms(CLASS)).toEqual([]);
        expect(getReviewTerms({ ...CLASS, gradeStatus: "under_review" })).toHaveLength(3);
        expect(getReviewTerms({ ...mixed, gradingPeriods: "whole-course" })).toEqual([]);
    });

    it("leaves out a term the class doesn't show", () => {
        expect(getFinalizedTerms({ ...mixed, gradingPeriods: "whole-course" })).toEqual([
            { key: "prelim", label: "Whole course" },
        ]);
    });

    it("takes the class's own status when the answer has no term's", () => {
        expect(getFinalizedTerms(CLASS)).toEqual([]);
        expect(getFinalizedTerms({ ...CLASS, gradeStatus: "finalized" })).toHaveLength(3);
    });

    it("says why a setting can't change, and nothing with no term finalized", () => {
        expect(sayCantChange([{ label: "Prelim" }], "this class can't be deleted")).toBe(
            "Prelim is finalized, so this class can't be deleted. Reopen it first.",
        );
        expect(sayCantChange([], "this class can't be deleted")).toBeNull();
    });

    it("says which are finalized, in the plural from two", () => {
        expect(describeFinalizedTerms([{ label: "Prelim" }])).toBe("Prelim is finalized");
        expect(describeFinalizedTerms([{ label: "Prelim" }, { label: "Midterm" }])).toBe(
            "Prelim and Midterm are finalized",
        );
    });
});

describe("what a finalized term's sheet and save say (T-JM-211)", () => {
    const prelim = [{ label: "Prelim" }];
    const both = [{ label: "Prelim" }, { label: "Midterm" }];

    it("uses the singular for one term and the plural for two", () => {
        expect(sayClosed(prelim)).toBe("Prelim is finalized. Reopen it to make changes.");
        expect(sayClosed(both)).toBe(
            "Prelim and Midterm are finalized. Reopen them to make changes.",
        );
        expect(sayNothingSaved(prelim)).toBe(
            "Prelim is finalized, so nothing was saved. Discard its changes or reopen it, then save again.",
        );
        expect(sayNothingSaved(both)).toBe(
            "Prelim and Midterm are finalized, so nothing was saved. Discard their changes or reopen them, then save again.",
        );
    });
});
