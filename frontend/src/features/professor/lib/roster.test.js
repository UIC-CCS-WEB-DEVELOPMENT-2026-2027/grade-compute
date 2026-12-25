// A class roster's official grades and missing tasks (spec/roles/professor.md
// §3, T-JM-66).
import { describe, expect, it } from "vitest";
import { getMissingByTask, getMissingTasks, getOfficialScores, getRosterRow } from "./roster.js";

const RULE = {
    criteria: [
        { id: "labs", name: "Labs", weight: 0.6, children: [] },
        { id: "exam", name: "Exam", weight: 0.4, children: [] },
    ],
    effectiveMultipliers: { labs: 0.6, exam: 0.4 },
};

const task = (id, title, maxScore, officialScore, extra = {}) => ({
    id,
    title,
    maxScore,
    officialScore,
    sequenceNumber: id,
    ...extra,
});

function entry(id, name, labScore, examScore) {
    return {
        id,
        studentId: id + 100,
        name,
        grades: {
            prelim: {
                labs: [task(1, "Lab 1", 50, labScore)],
                exam: [task(2, "Prelim Exam", 100, examScore)],
                retired: [task(3, "Old quiz", 10, null)],
            },
            midterm: {},
            finals: {},
        },
    };
}

it("lists a student's official scores, without the tasks the rule no longer has", () => {
    expect(getOfficialScores(entry(1, "Ana", 45, null), RULE)).toEqual([
        {
            taskId: 1,
            title: "Lab 1",
            term: "prelim",
            termLabel: "Prelim",
            criterionName: "Labs",
            score: 45,
            maxScore: 50,
        },
    ]);
});

describe("getMissingTasks", () => {
    it("lists the class's tasks with no official score, under the rule's criteria only", () => {
        expect(getMissingTasks(entry(1, "Ana", 42, null), RULE)).toEqual([
            {
                taskId: 2,
                title: "Prelim Exam",
                term: "prelim",
                termLabel: "Prelim",
                criterionName: "Exam",
            },
        ]);
        expect(getMissingTasks(entry(1, "Ana", 42, 81), RULE)).toEqual([]);
    });
});

describe("getRosterRow", () => {
    it("gives each term's official grade, the final grade and the missing count", () => {
        const row = getRosterRow(entry(1, "Ana", 42, 81), RULE);
        expect(row.terms.prelim).toBeCloseTo(82.8);
        expect(row.terms.midterm).toBeNull();
        expect(row.final).toBeCloseTo(82.8);
        expect(row.missing).toEqual([]);
    });
});

describe("getMissingByTask", () => {
    it("lists each task with the students who have no score for it, in task order", () => {
        const roster = [
            entry(1, "Ana", 42, null),
            entry(2, "Ben", null, null),
            entry(3, "Cy", 40, 70),
        ];
        expect(getMissingByTask(roster, RULE)).toEqual([
            {
                taskId: 1,
                title: "Lab 1",
                term: "prelim",
                termLabel: "Prelim",
                criterionName: "Labs",
                students: ["Ben"],
            },
            {
                taskId: 2,
                title: "Prelim Exam",
                term: "prelim",
                termLabel: "Prelim",
                criterionName: "Exam",
                students: ["Ana", "Ben"],
            },
        ]);
    });
});
