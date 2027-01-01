// Task names in a term (spec/roles/professor.md §5, §11, T-JM-199). The pairs
// of names are the API's too (backend/tests/data/task-names.json), so the
// browser and the API always call the same names the same.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getRepeatedTitles, nextTaskTitle, titleKey } from "./taskNames";

const PAIRS = JSON.parse(
    readFileSync(
        new URL("../../../../../backend/tests/data/task-names.json", import.meta.url),
        "utf8",
    ),
);

describe("titleKey", () => {
    it.each(PAIRS.same)("calls %j and %j one name", (a, b) => {
        expect(titleKey(a)).toBe(titleKey(b));
    });

    it.each(PAIRS.different)("keeps %j and %j apart", (a, b) => {
        expect(titleKey(a)).not.toBe(titleKey(b));
    });
});

describe("nextTaskTitle", () => {
    it("continues the number at the end of the group's last task", () => {
        expect(nextTaskTitle(["TLA.1", "TLA.2", "TLA.3"], "TLA")).toBe("TLA.4");
        expect(nextTaskTitle(["Quiz 2"], "Quizzes")).toBe("Quiz 3");
        expect(nextTaskTitle(["Lab 9"], "Labs")).toBe("Lab 10");
    });

    it("gives a title with no number a 2, and an empty group its criterion's name and 1", () => {
        expect(nextTaskTitle(["Prelim Exam"], "Exam")).toBe("Prelim Exam 2");
        expect(nextTaskTitle([], "AT")).toBe("AT 1");
        expect(nextTaskTitle(["", "  "], "AT")).toBe("AT 1");
    });

    it("goes past every number the term uses with the same words, however they're typed", () => {
        const taken = ["TLA.1", "TLA.4", "TLA.5", "tla 8", "AT.20", "TLA.30.1"];
        expect(nextTaskTitle(["TLA.1", "TLA.4"], "TLA", { taken })).toBe("TLA.9");
        expect(nextTaskTitle(["TLA.5", "tla 8"], "TLA", { taken })).toBe("tla 9");
        expect(
            nextTaskTitle(["Prelim Exam"], "Exam", { taken: ["Prelim Exam", "Prelim Exam 2"] }),
        ).toBe("Prelim Exam 3");
    });

    it("starts an empty group after the groups with its criterion's name", () => {
        const taken = ["TLA.1", "TLA.2", "AT 1"];
        expect(nextTaskTitle([], "TLA", { alike: ["TLA.1", "TLA.2"], taken })).toBe("TLA.3");
        // None of them has a task, but the name is used under another criterion.
        expect(nextTaskTitle([], "AT", { taken })).toBe("AT 2");
    });
});

// A task of the record, as getRecordTasks gives it: saved is its saved title,
// or null for a new one.
const task = (ref, saved, title = saved, more = {}) => ({
    ref,
    term: "prelim",
    criterionKey: "co1",
    task: saved === null ? null : { id: ref, title: saved },
    title,
    deleted: false,
    ...more,
});

describe("getRepeatedTitles", () => {
    it("marks a new or renamed task with a used name, whatever its criterion, in the other's spelling", () => {
        expect(
            getRepeatedTitles([
                task(1, "TLA.1"),
                task(2, "TLA.2", "tla 1", { criterionKey: "co2" }),
                task("new-1", null, "TLA1"),
            ]),
        ).toEqual({
            2: "Another task this term is already named TLA.1.",
            "new-1": "Another task this term is already named TLA.1.",
        });
    });

    it("marks both of two tasks given one name, so the one just typed is always marked", () => {
        expect(
            getRepeatedTitles([task(1, "Lab 1", "Quiz 1"), task("new-1", null, "quiz.1")]),
        ).toEqual({
            1: "Another task this term is already named quiz.1.",
            "new-1": "Another task this term is already named Quiz 1.",
        });
    });

    it("goes by the names the save leaves", () => {
        // Two tasks swap names; a deleted task's name is used again.
        expect(getRepeatedTitles([task(1, "TLA.1", "TLA.2"), task(2, "TLA.2", "TLA.1")])).toEqual(
            {},
        );
        expect(
            getRepeatedTitles([
                task(1, "TLA.1", "TLA.1", { deleted: true }),
                task("new-1", null, "TLA.1"),
            ]),
        ).toEqual({});
    });

    it("leaves other terms, names that already repeated, and empty names alone", () => {
        expect(
            getRepeatedTitles([
                task(1, "TLA.1"),
                task(2, "TLA.1"),
                task(3, "TLA.1", " TLA.1 "),
                task("new-1", null, "TLA.1", { term: "midterm" }),
                task("new-2", null, " "),
                task("new-3", null, ""),
            ]),
        ).toEqual({});
    });
});
