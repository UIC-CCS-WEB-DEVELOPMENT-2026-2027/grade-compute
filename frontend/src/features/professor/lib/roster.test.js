// A class roster's official grades and missing tasks (spec/roles/professor.md
// §3, T-JM-66).
import { describe, expect, it } from "vitest";
import {
    getFormerGrades,
    getMissingByTask,
    getMissingTasks,
    getOfficialScores,
    getRosterRow,
} from "./roster.js";

const RULE = {
    criteria: [
        { id: "labs", name: "Labs", weight: 0.6, children: [] },
        { id: "exam", name: "Exam", weight: 0.4, children: [] },
    ],
    effectiveMultipliers: { labs: 0.6, exam: 0.4 },
};
const CLASS = { rule: RULE, gradingPeriods: "prelim-midterm-finals" };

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

it("lists a student's official scores, also under a criterion the rule no longer has", () => {
    const ana = entry(1, "Ana", 45, null);
    expect(getOfficialScores(ana, CLASS)).toEqual([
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

    ana.grades.prelim.retired[0].officialScore = 8;
    expect(getOfficialScores(ana, CLASS)[1]).toMatchObject({
        title: "Old quiz",
        criterionName: "No longer in the rule",
        score: 8,
    });
    expect(getMissingTasks(ana, CLASS).map(({ title }) => title)).toEqual(["Prelim Exam"]);
});

describe("getMissingTasks", () => {
    it("lists the class's tasks with no official score, under the rule's criteria only", () => {
        expect(getMissingTasks(entry(1, "Ana", 42, null), CLASS)).toEqual([
            {
                taskId: 2,
                title: "Prelim Exam",
                term: "prelim",
                termLabel: "Prelim",
                criterionName: "Exam",
            },
        ]);
        expect(getMissingTasks(entry(1, "Ana", 42, 81), CLASS)).toEqual([]);
    });
});

describe("getRosterRow", () => {
    it("gives each term's official grade, the final grade and the missing count", () => {
        const row = getRosterRow(entry(1, "Ana", 42, 81), CLASS);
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
        expect(getMissingByTask(roster, CLASS)).toEqual([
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

// The professor lowered Lab 2's maximum after this student left (T-JM-175).
describe("a former student's score above its task's maximum", () => {
    const zeroEmpty = { ...CLASS, rule: { ...RULE, settings: { emptyTasks: "zero" } } };
    const ana = entry(1, "Ana", 45, 90);
    ana.grades.prelim.labs.push(task(6, "Lab 2", 40, 48));

    it("doesn't count in their grades, not as empty either", () => {
        for (const schoolClass of [CLASS, zeroEmpty]) {
            const { terms } = getFormerGrades(ana, schoolClass);
            expect(terms.prelim).toBeCloseTo(90, 10);
        }
        expect(getRosterRow(ana, CLASS).terms.prelim).toBeGreaterThan(90);
    });

    it("stays among their records", () => {
        expect(getOfficialScores(ana, CLASS).at(1)).toMatchObject({ title: "Lab 2", score: 48 });
    });
});

// A class that changed to one period keeps the other terms' tasks (T-JM-164).
describe("a term the class doesn't show", () => {
    const whole = { ...CLASS, gradingPeriods: "whole-course" };
    const ana = entry(1, "Ana", 45, 90);
    ana.grades.midterm = {
        labs: [task(4, "Lab 2", 50, 5), task(5, "Lab 3", 50, null)],
    };

    it("counts in no grade, and its tasks aren't missing", () => {
        const row = getRosterRow(ana, whole);
        expect(row.final).toBeCloseTo(90, 10);
        expect(row.terms).toEqual({ prelim: row.final });
        expect(row.missing).toEqual([]);
        expect(getMissingByTask([ana], whole)).toEqual([]);

        expect(getRosterRow(ana, CLASS).final).toBeCloseTo(50, 10);
        expect(getMissingTasks(ana, CLASS).map(({ title }) => title)).toEqual(["Lab 3"]);
    });

    it("still lists its scores among the student's records, under the term's own name", () => {
        expect(
            getOfficialScores(ana, whole).map(({ termLabel, title }) => [termLabel, title]),
        ).toEqual([
            ["Whole course", "Lab 1"],
            ["Whole course", "Prelim Exam"],
            ["Midterm", "Lab 2"],
        ]);
    });
});
