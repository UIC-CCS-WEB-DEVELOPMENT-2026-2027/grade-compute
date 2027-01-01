import { expect, it } from "vitest";
import { matchFile } from "@/features/professor/import/lib/matchFile";
import { readRecords } from "@/features/professor/import/lib/readRecords";
import { getScoreFacts } from "@/features/professor/import/lib/scoreFacts";
import { buildRuleMath, createTree } from "@/lib/rules";
import { makeImportClass } from "@/test/importClass";
import { makeTermSheet } from "@/test/importFiles";
import { makeWorkbook } from "@/test/workbook";

const rule = buildRuleMath(
    createTree([
        { name: "Quizzes", weight: 40 },
        { name: "Exam", weight: 60 },
    ]),
);
const [quizzes, exam] = Object.keys(rule.effectiveMultipliers);

// Ana has 8 of 10 saved for the quiz and the file says 9. Her exam is 30 of 50.
function open({ changes = [], savedAt = null, gradingPeriods } = {}) {
    const classData = makeImportClass({
        rule,
        students: ["Ana Santos", "Ben Cruz", "Carla Reyes"],
        tasks: [
            { id: 7, title: "Quiz 1", term: "prelim", criterionKey: quizzes, maxScore: 10 },
            { id: 8, title: "Exam", term: "prelim", criterionKey: exam, maxScore: 50 },
        ],
        scores: { "901:7": 8, "901:8": 30 },
        gradingPeriods,
    });
    const sheet = makeTermSheet(
        "Prelim",
        [
            ["Quizzes", [["Quiz 1", 10]]],
            ["Exam", [["Exam", 50]]],
        ],
        [
            ["Santos, Ana", [9, 30]],
            ["Cruz, Ben", [8, 17]],
            ["Reyes, Carla", [7, 15]],
        ],
    );
    const match = matchFile(readRecords(makeWorkbook([sheet])), classData);
    return getScoreFacts(match.conflicts[0], { match, classData, changes, savedAt });
}
const CHANGE = {
    enrolmentId: 901,
    taskId: 7,
    oldScore: 7,
    newScore: 8,
    changedAt: "2026-11-10T02:00:00Z",
    reason: "Rechecked item 4",
};

it("says the grade each score gives", () => {
    expect(open()).toEqual({
        keep: ["Saved in CompUGrade", "Prelim grade stays 68%"],
        use: ["In your file", "Prelim grade becomes 72%"],
        note: "",
    });
    expect(open({ gradingPeriods: "whole-course" }).keep[1]).toBe("The grade stays 68%");
});

it("says when the saved score changed and why, and that the file is older", () => {
    const other = { ...CHANGE, enrolmentId: 902, reason: "Somebody else's" };
    const facts = open({ changes: [other, CHANGE], savedAt: "2026-11-05T02:00:00Z" });
    expect(facts.keep[1]).toBe("Changed on Nov 10, 2026: “Rechecked item 4”");
    expect(facts.use[1]).toBe("File last saved on Nov 5, 2026");
    expect(facts.note).toMatch(/may be an old copy/);
});

it("has no note when the file is newer, or doesn't say when it was saved", () => {
    const changes = [{ ...CHANGE, reason: null }];
    expect(open({ changes, savedAt: "2026-11-20T02:00:00Z" }).note).toBe("");
    const facts = open({ changes });
    expect(facts.note).toBe("");
    expect(facts.keep[1]).toBe("Changed on Nov 10, 2026");
    expect(facts.use).toHaveLength(2);
});
