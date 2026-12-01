// Characterization tests for terms.js.
import { describe, expect, it } from "vitest";
import { getClassTerms, getTermLabel, TERM_KEYS, TERM_LABELS, TERMS, toTermKey } from "./terms.js";

describe("terms", () => {
    it("lists the three terms in order", () => {
        expect(TERMS).toEqual([
            { key: "prelim", label: "Prelim" },
            { key: "midterm", label: "Midterm" },
            { key: "finals", label: "Finals" },
        ]);
    });

    it("derives the term keys and labels from the list", () => {
        expect(TERM_KEYS).toEqual(["prelim", "midterm", "finals"]);
        expect(TERM_LABELS).toEqual({ prelim: "Prelim", midterm: "Midterm", finals: "Finals" });
    });

    it("toTermKey lower-cases a known term", () => {
        expect(toTermKey("Midterm")).toBe("midterm");
        expect(toTermKey("FINALS")).toBe("finals");
        expect(toTermKey("prelim")).toBe("prelim");
    });

    it("toTermKey falls back to prelim for anything else", () => {
        expect(toTermKey(null)).toBe("prelim");
        expect(toTermKey(undefined)).toBe("prelim");
        expect(toTermKey("")).toBe("prelim");
        expect(toTermKey("summer")).toBe("prelim");
        expect(toTermKey(" midterm ")).toBe("prelim");
    });

    it("getTermLabel returns the label, or Prelim for an unknown key", () => {
        expect(getTermLabel("finals")).toBe("Finals");
        expect(getTermLabel("Finals")).toBe("Prelim");
        expect(getTermLabel(undefined)).toBe("Prelim");
    });
});

describe("a class's grading periods (T-JM-68)", () => {
    it("names the terms each grading period uses", () => {
        expect(getClassTerms(undefined)).toBe(TERMS);
        expect(getClassTerms("whole-course").map((term) => term.label)).toEqual(["Whole course"]);
        expect(getClassTerms("three-terms").map((term) => term.label)).toEqual([
            "Term 1",
            "Term 2",
            "Term 3",
        ]);
    });

    it("keeps the address on a term the class uses, and names it", () => {
        const whole = getClassTerms("whole-course");
        expect(toTermKey("midterm", whole)).toBe("prelim");
        expect(getTermLabel("prelim", whole)).toBe("Whole course");
        expect(getTermLabel("finals", getClassTerms("three-terms"))).toBe("Term 3");
    });
});
