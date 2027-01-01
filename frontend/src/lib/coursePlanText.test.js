import { describe, expect, it } from "vitest";
import { describeCourseTarget, describeCourseTerm } from "./coursePlanText.js";

describe("describeCourseTerm", () => {
    it("says how a term stands", () => {
        expect(describeCourseTerm({ done: true, grade: 80 })).toBe("80% done");
        expect(describeCourseTerm({ done: false, grade: 60 })).toBe("60% so far");
        expect(describeCourseTerm({ done: false, grade: null })).toBe("No scores yet");
        // Only a released term can be done with no grade.
        expect(describeCourseTerm({ done: true, grade: null })).toBe("No official grade");
    });
});

// What the button beside it does, or how the target stands (T-JM-214).
describe("describeCourseTarget", () => {
    const say = (values) =>
        describeCourseTarget({
            label: "Finals",
            goal: 85,
            needed: 96,
            target: 90,
            isProfessorsClass: true,
            isFollowing: false,
            isTyped: false,
            ...values,
        });
    const SETS = "Sets your Finals target to 96%, to reach your goal of 85% for the course.";

    it("says what the button does, and that the target then changes by itself", () => {
        expect(say()).toBe(
            `${SETS} It changes by itself when a term's grade becomes final, and we'll tell you.`,
        );
    });

    it("says that a target follows the goal, whatever the goal needs today", () => {
        const following = "It changes by itself to fit your goal of 85%.";
        expect(say({ isFollowing: true, target: 96 })).toBe(
            `Your Finals target is 96%. ${following}`,
        );
        expect(say({ isFollowing: true, target: 94 })).toBe(
            `Your Finals target is 94%. ${following}`,
        );
    });

    it("says that a typed target stays", () => {
        expect(say({ isTyped: true })).toBe(
            "You set this target yourself, so it won't change by itself. We'll ask you first if you need a different one.",
        );
    });

    it("promises nothing in the student's own subject, which has no final terms", () => {
        const own = { isProfessorsClass: false };
        expect(say(own)).toBe(SETS);
        expect(say({ ...own, isTyped: true })).toBe(SETS);
        expect(say({ ...own, isTyped: true, target: 96 })).toBe("Your Finals target is 96%.");
    });
});
