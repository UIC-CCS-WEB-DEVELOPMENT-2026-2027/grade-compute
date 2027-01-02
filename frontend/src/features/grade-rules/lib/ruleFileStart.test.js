import { describe, expect, it } from "vitest";
import { startFromFile } from "./ruleFileStart";

const tree = { id: "root", children: [] };
const settings = { rounding: "none" };
const ALL = { same: 500, of: 500, example: null, isOwnStudents: false };

// The note for a choice that differs from a perfect one in the given ways.
function noteFor({ notes, check = ALL, problem = null, finalGrade = "average" } = {}) {
    const choice = {
        tree,
        settings,
        notes: {
            shortened: [],
            notInFile: [],
            isTyped: false,
            hasWeights: true,
            isLowestDropped: false,
            bonus: [],
            isUnclear: false,
            ...notes,
        },
        check,
        problem,
    };
    return startFromFile({ fileName: "My class.xlsx", choice, finalGrade });
}

describe("startFromFile", () => {
    it("hands over the criteria, the settings and what to mark", () => {
        const start = noteFor({ notes: { shortened: ["a"], notInFile: ["passingGrade"] } });
        expect(start).toEqual({
            tree,
            settings,
            lines: ["Made from My class.xlsx. It gives the same grades as your file."],
            isSure: true,
            shortened: ["a"],
            notInFile: ["passingGrade"],
        });
    });

    it("gives an example when the grades differ", () => {
        const check = { ...ALL, same: 412, example: { file: 83.456, here: 81 } };
        expect(noteFor({ check })).toMatchObject({
            lines: [
                "Made from My class.xlsx. It gives the same grades as your file for 412 of 500 made-up students. For example, scores that give 83.46 in your file give 81 here. Check it before you save.",
            ],
            isSure: false,
        });
    });

    it("says when nothing could be compared", () => {
        expect(noteFor({ check: null })).toMatchObject({
            lines: [
                "Made from My class.xlsx. It couldn't be checked against your file. Check it before you save.",
            ],
            isSure: false,
        });
    });

    it.each([
        [
            { kind: "formula", cell: "K12", name: "PERCENTRANK" },
            "Cell K12 uses PERCENTRANK, which CompUGrade can't read. The criteria are filled in; type their weights.",
        ],
        [
            { kind: "weights" },
            "Its formulas give no grade for made-up scores. The criteria are filled in; type their weights.",
        ],
        [
            { kind: "items" },
            "Its highest scores weren't found, so its weights couldn't be worked out. The criteria are filled in; type their weights.",
        ],
        [
            { kind: "shape" },
            "Its formulas group the tasks in a way a rule can't. The criteria come from its headings; type their weights.",
        ],
    ])("says why the weights are left to type: %j", (problem, words) => {
        expect(noteFor({ problem, check: null })).toMatchObject({
            lines: [`Made from My class.xlsx. ${words}`],
            isSure: false,
        });
    });

    it("says where typed grades' weights come from, and checks the file's own students", () => {
        const check = { same: 38, of: 40, example: null, isOwnStudents: true };
        expect(noteFor({ notes: { isTyped: true }, check })).toMatchObject({
            lines: [
                "Made from My class.xlsx. Its grades are typed, not calculated, so the weights come from its headings. It gives the grade in your file for 38 of 40 students.",
            ],
            isSure: false,
        });
        const one = { same: 1, of: 1, example: null, isOwnStudents: true };
        const sure = noteFor({ notes: { isTyped: true }, check: one });
        expect(sure.lines[0]).toMatch(/for 1 of 1 student\.$/);
        expect(sure.isSure).toBe(true);
        // Without percentages there is nothing to compare yet.
        expect(noteFor({ notes: { isTyped: true, hasWeights: false }, check: one })).toMatchObject({
            lines: [
                "Made from My class.xlsx. Its grades are typed, not calculated, so type the weights.",
            ],
            isSure: false,
        });
    });

    it("says what the file does that a rule doesn't", () => {
        const check = { ...ALL, same: 20, example: { file: 80, here: 70 } };
        const { lines, isSure } = noteFor({
            notes: { isLowestDropped: true, bonus: ["Bonus", "Extra work"] },
            check,
            finalGrade: "other",
        });
        expect(lines.slice(1)).toEqual([
            "Your file leaves out the lowest score. CompUGrade counts every score.",
            "Your file adds a bonus (Bonus and Extra work). A rule can't hold one, so it was left out.",
            "Your file's final grade isn't the average of its terms. CompUGrade averages them.",
        ]);
        expect(isSure).toBe(false);
        // Enough on its own to need a look.
        expect(noteFor({ finalGrade: "other" }).isSure).toBe(false);
        expect(noteFor({ finalGrade: null }).isSure).toBe(true);
    });

    it("doesn't claim the same grades when a bonus or a later step was left out", () => {
        expect(noteFor({ notes: { bonus: ["Bonus"] } })).toMatchObject({
            lines: [
                "Made from My class.xlsx. Without the bonus (Bonus), it gives the same grades as your file. A rule can't hold a bonus.",
            ],
            isSure: false,
        });
        expect(noteFor({ notes: { isUnclear: true } })).toMatchObject({
            lines: [
                "Made from My class.xlsx. It adds up the scores as your file does, but CompUGrade couldn't follow what your file does with the grade after that. Check the grading settings before you save.",
            ],
            isSure: false,
        });
    });
});
