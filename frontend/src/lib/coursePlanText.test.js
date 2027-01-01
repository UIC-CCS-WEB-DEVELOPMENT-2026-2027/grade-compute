import { describe, expect, it } from "vitest";
import { describeCourseTerm } from "./coursePlanText.js";

describe("describeCourseTerm", () => {
    it("says how a term stands", () => {
        expect(describeCourseTerm({ done: true, grade: 80 })).toBe("80% done");
        expect(describeCourseTerm({ done: false, grade: 60 })).toBe("60% so far");
        expect(describeCourseTerm({ done: false, grade: null })).toBe("No scores yet");
        // Only a released term can be done with no grade.
        expect(describeCourseTerm({ done: true, grade: null })).toBe("No official grade");
    });
});
