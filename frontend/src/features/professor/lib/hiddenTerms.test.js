// What the professor is told about tasks in terms the class doesn't show
// (spec/roles/professor.md §8, §15, T-JM-164).
import { describe, expect, it } from "vitest";
import { getHiddenNote, getHidingWarning, getReleaseWarning } from "./hiddenTerms.js";

const schoolClass = (gradingPeriods, midterm, finals) => ({
    gradingPeriods,
    scoredTasks: { prelim: 3, midterm, finals },
});

describe("getHidingWarning", () => {
    it("counts the scored tasks a change hides and names their terms", () => {
        expect(getHidingWarning(schoolClass("prelim-midterm-finals", 2, 1), "whole-course")).toBe(
            "3 tasks with scores are in Midterm and Finals, which this class won't show any more. They won't count in the final grade. Nothing is deleted: switch back, and they show and count again.",
        );
        expect(getHidingWarning(schoolClass("three-terms", 1, 0), "whole-course")).toBe(
            "1 task with scores is in Term 2, which this class won't show any more. It won't count in the final grade. Nothing is deleted: switch back, and it shows and counts again.",
        );
    });

    it.each([
        ["no scored task in them", schoolClass("prelim-midterm-finals", 0, 0), "whole-course"],
        ["the same terms", schoolClass("prelim-midterm-finals", 2, 1), "three-terms"],
        ["terms hidden already", schoolClass("whole-course", 2, 1), "whole-course"],
        ["terms that show again", schoolClass("whole-course", 2, 1), "three-terms"],
    ])("says nothing for %s", (_, current, next) => {
        expect(getHidingWarning(current, next)).toBe("");
    });
});

it("says how many tasks are hidden, now and before a release", () => {
    const many = schoolClass("whole-course", 2, 1);
    expect(getHiddenNote(many)).toBe("3 tasks with scores are hidden and don't count.");
    expect(getReleaseWarning(many)).toBe("3 tasks with scores are hidden and won't count.");

    const one = schoolClass("whole-course", 0, 1);
    expect(getHiddenNote(one)).toBe("1 task with scores is hidden and doesn't count.");
    expect(getReleaseWarning(one)).toBe("1 task with scores is hidden and won't count.");

    for (const none of [schoolClass("three-terms", 2, 1), { gradingPeriods: "whole-course" }]) {
        expect(getHiddenNote(none)).toBe("");
        expect(getReleaseWarning(none)).toBe("");
    }
});
