// What each Recent Update says and where it leads (F2a, T-1).
import { describe, expect, it } from "vitest";
import { makeUpdate } from "@/test/apiFixtures.js";
import { describeUpdate, getUpdateLink } from "./updateText";

const task = (title, score = 18, id = 7) => ({ id, title, score, maxScore: 20 });

describe("describeUpdate", () => {
    it.each([
        [
            "a first score",
            { kind: "new_scores", tasks: [task("Quiz 1")] },
            "New score in IT101: Quiz 1, 18 out of 20.",
        ],
        [
            "two scores of one day",
            { kind: "new_scores", tasks: [task("Quiz 1"), task("Exam")] },
            "2 new scores in IT101: Quiz 1 and Exam.",
        ],
        [
            "three scores of one day",
            { kind: "new_scores", tasks: [task("Quiz 1"), task("Quiz 2"), task("Exam")] },
            "3 new scores in IT101: Quiz 1, Quiz 2 and Exam.",
        ],
        [
            "a changed score",
            { kind: "changed_score", tasks: [task("Quiz 1")], from: 15, to: 18 },
            "Your score changed in IT101: Quiz 1, from 15 to 18.",
        ],
        [
            "a score changed to 0",
            { kind: "changed_score", tasks: [task("Quiz 1", 0)], from: 15, to: 0 },
            "Your score changed in IT101: Quiz 1, from 15 to 0.",
        ],
        [
            "a removed score",
            { kind: "changed_score", tasks: [task("Quiz 1", null)], from: 15, to: null },
            "Your score was removed in IT101: Quiz 1.",
        ],
        [
            "a term's grades released",
            { kind: "released" },
            "Your Midterm grade in IT101 is ready to check.",
        ],
        [
            "a term's grades finalized",
            { kind: "finalized", courseFinal: false },
            "Your Midterm grade in IT101 is final.",
        ],
        [
            "the last term's grades finalized",
            { kind: "finalized", term: "finals", courseFinal: true },
            "Your Finals grade in IT101 is final, and so is your final grade.",
        ],
        [
            "a term's grades reopened",
            { kind: "reopened" },
            "Your professor reopened the Midterm grades in IT101.",
        ],
        [
            "a term of a class with Term 1 to Term 3",
            { kind: "released", gradingPeriods: "three-terms" },
            "Your Term 2 grade in IT101 is ready to check.",
        ],
        [
            "a whole class released",
            { kind: "released", term: null },
            "Your final grade in IT101 is ready to check.",
        ],
        [
            "a whole class finalized",
            { kind: "finalized", term: null, courseFinal: true },
            "Your final grade in IT101 is final.",
        ],
        [
            "a whole class reopened",
            { kind: "reopened", term: null },
            "Your professor reopened the grades in IT101.",
        ],
        [
            "an answered question",
            { kind: "answered", tasks: [task("Quiz 1")] },
            "Your professor answered your question about Quiz 1 in IT101.",
        ],
    ])("tells %s", (_, values, text) => {
        expect(describeUpdate(makeUpdate(values))).toBe(text);
    });

    it("says teacher in Simple view", () => {
        expect(describeUpdate(makeUpdate({ kind: "reopened" }), "teacher")).toBe(
            "Your teacher reopened the Midterm grades in IT101.",
        );
        expect(
            describeUpdate(makeUpdate({ kind: "answered", tasks: [task("Quiz 1")] }), "teacher"),
        ).toBe("Your teacher answered your question about Quiz 1 in IT101.");
    });
});

describe("getUpdateLink", () => {
    it("opens the subject at the task, the first of several", () => {
        const tasks = [task("Quiz 1", 18, 7), task("Exam", 15, 9)];
        expect(getUpdateLink(makeUpdate({ kind: "new_scores", tasks }))).toBe(
            "/student/subject/101?term=midterm&task=7",
        );
    });

    it("opens it at that term's grade", () => {
        expect(getUpdateLink(makeUpdate({ kind: "released" }))).toBe(
            "/student/subject/101?term=midterm",
        );
    });

    it("names no term for the whole class", () => {
        expect(getUpdateLink(makeUpdate({ kind: "finalized", term: null }))).toBe(
            "/student/subject/101",
        );
    });
});
