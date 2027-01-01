import { describe, expect, it } from "vitest";
import { buildRuleFields, getRuleLeaves } from "@/lib/rules";
import { DEFAULT_RULE_SETTINGS } from "@/lib/ruleSettings";
import { collegeSheets, mastersSheets, STUDENTS } from "@/test/classRecordFiles";
import { makeRandomClassRecord } from "@/test/randomClassRecord";
import { makeWorkbook } from "@/test/workbook";
import { findSameRule, readRules } from "./readRules";

// "CO1 › TLA 7": each criterion with its part of the grade.
const weightsOf = ({ rule }) =>
    getRuleLeaves(rule).map(
        ({ path, effectiveShare }) => `${path.join(" › ")} ${effectiveShare / 100}`,
    );

const read = (sheets) => readRules(makeWorkbook(sheets));

// Quiz 1 and Quiz 2 under Quizzes, and an Exam. give(row) is the grade's
// formula, or a number for a typed one.
function makeSheet(
    give,
    { name = "Record", items = [10, 20, 60], groups = ["Quizzes", "Exam"], more } = {},
) {
    return {
        name,
        merges: ["B1:C1"],
        rows: [
            [null, groups[0], null, groups[1]],
            ["Name", "Quiz 1", "Quiz 2", "Score", ...(more?.head ?? []), "Grade"],
            ["Number of items", ...items],
            ...STUDENTS.map((student, index) => {
                const row = index + 4;
                const scores = [5 + (index % 5), 11 + index, 30 + index * 3];
                return [student, ...scores, ...(more?.cells(row, index) ?? []), give(row, scores)];
            }),
        ],
    };
}
const MEAN = (row) => `(B${row}/B$3+C${row}/C$3)/2*40+D${row}/D$3*60`;

describe("readRules", () => {
    it("makes the college layout's rule from its formulas", () => {
        const { choices, finalGrade } = read(collegeSheets());
        expect(choices).toHaveLength(1);
        const [choice] = choices;
        expect(choice.labels).toEqual(["Prelim", "Midterm", "Finals"]);
        expect(weightsOf(choice)).toEqual([
            "CO1 › TLA 7",
            "CO1 › AT 16.34",
            "CO2 › TLA 7",
            "CO2 › AT 16.33",
            "CO3 › TLA 7",
            "CO3 › AT 16.33",
            "Exam 30",
        ]);
        expect(choice.settings).toEqual({
            ...DEFAULT_RULE_SETTINGS,
            conversion: "linear",
            conversionBase: 40,
            emptyTasks: "zero",
            descriptors: [
                { min: 0, label: "Failed" },
                { min: 75, label: "Passed" },
            ],
        });
        expect(choice.check).toEqual({ same: 500, of: 500, example: null, isOwnStudents: false });
        expect(choice.notes.notInFile).toEqual([]);
        expect(choice.problem).toBeNull();
        expect(finalGrade).toBe("average");
    });

    it("makes the Master's layout's rule, with its scale and passing grade", () => {
        const { choices, finalGrade } = read(mastersSheets());
        const [choice] = choices;
        expect(weightsOf(choice)).toEqual([
            "Teaching-Learning Activities 30",
            "Assessment Tasks › CO 1 10",
            "Assessment Tasks › CO 2 10",
            "Assessment Tasks › CO 3 10",
            "Assessment Tasks › CO 4 10",
            "Midterm Exam 15",
            "Finals Exam 15",
        ]);
        expect(choice.settings).toMatchObject({
            conversion: "linear",
            conversionBase: 40,
            emptyTasks: "zero",
            rounding: "whole",
            passingGrade: 85,
            descriptors: [
                { min: 0, label: "No Credit" },
                { min: 85, label: "Passed" },
            ],
        });
        expect(choice.settings.gradeScale.map(({ min, value }) => `${min} ${value}`)).toEqual([
            "0 2.0",
            "81 1.9",
            "83 1.8",
            "85 1.7",
            "87 1.6",
            "89 1.5",
            "91 1.4",
            "93 1.3",
            "95 1.2",
            "97 1.1",
            "99 1.0",
        ]);
        expect(choice.check).toMatchObject({ same: 500, of: 500 });
        // A 116-character heading, cut at its colon.
        const [tla] = choice.tree.children;
        expect(choice.notes.shortened).toEqual([tla.id]);
        // One sheet, so there are no terms to average.
        expect(finalGrade).toBeNull();
    });

    it("makes a rule that the editor can save", () => {
        for (const sheets of [collegeSheets(), mastersSheets()]) {
            const [{ tree, settings }] = read(sheets).choices;
            const details = { ruleName: "From a file", tags: [], schools: [], settings };
            expect(buildRuleFields([], { ...details, tree }).errors).toEqual({});
        }
    });

    it("tells a mean from a total over a total", () => {
        const [mean] = read([makeSheet((row) => `=${MEAN(row)}`)]).choices;
        expect(weightsOf(mean)).toEqual(["Quizzes 40", "Exam 60"]);
        expect(mean.settings).toMatchObject({ componentTotals: false, conversion: "none" });

        const totals = (row) => `=SUM(B${row}:C${row})/SUM(B$3:C$3)*40+D${row}/D$3*60`;
        const [total] = read([makeSheet(totals)]).choices;
        expect(weightsOf(total)).toEqual(["Quizzes 40", "Exam 60"]);
        expect(total.settings.componentTotals).toBe(true);
        expect(total.check).toMatchObject({ same: 500, of: 500 });
    });

    it("doesn't take a mean for a total when every highest score is the same", () => {
        const typedIn = (row) => `=(B${row}/20+C${row}/20)/2*40+D${row}/60*60`;
        const sheet = makeSheet(typedIn, { items: [] });
        const [mean] = read([sheet]).choices;
        expect(weightsOf(mean)).toEqual(["Quizzes 40", "Exam 60"]);
        expect(mean.settings.componentTotals).toBe(false);

        const added = (row) => `=SUM(B${row}:C${row})/40*40+D${row}/60*60`;
        const [total] = read([makeSheet(added, { items: [] })]).choices;
        expect(weightsOf(total)).toEqual(["Quizzes 40", "Exam 60"]);
        expect(total.settings.componentTotals).toBe(true);
    });

    it("tells an empty score that is left out from one that counts as 0", () => {
        const skip = (row) => `=AVERAGE(E${row}:F${row})*40+D${row}/D$3*60`;
        const more = {
            head: ["Quiz 1 %", "Quiz 2 %"],
            cells: (row) => [`=IF(B${row}="","",B${row}/B$3)`, `=IF(C${row}="","",C${row}/C$3)`],
        };
        const [choice] = read([makeSheet(skip, { more })]).choices;
        // The exam counts as 0 and two quizzes don't, so most are left out.
        expect(choice.settings.emptyTasks).toBe("skip");
        expect(choice.check.same).toBeLessThan(choice.check.of);
        expect(choice.check.example).not.toBeNull();

        expect(read([makeSheet((row) => `=${MEAN(row)}`)]).choices[0].settings.emptyTasks).toBe(
            "zero",
        );
    });

    it("reads a lookup table, and folds a base into it", () => {
        const table = {
            name: "Table",
            rows: [
                [0, 60],
                [50, 70],
                [60, 75],
                [80, 88],
                [95, 99],
            ],
        };
        const look = (grade) => `=VLOOKUP(${grade},Table!$A$1:$B$5,2)`;
        const [plain] = read([makeSheet((row) => look(MEAN(row))), table]).choices;
        expect(plain.settings).toMatchObject({
            conversion: "table",
            conversionBase: null,
            conversionTable: [
                { min: 0, grade: 60 },
                { min: 50, grade: 70 },
                { min: 60, grade: 75 },
                { min: 80, grade: 88 },
                { min: 95, grade: 99 },
            ],
        });
        expect(plain.check).toMatchObject({ same: 500, of: 500 });

        // Every score lifted from 50: a grade of 60 is a plain 20.
        const [lifted] = read([makeSheet((row) => look(`((${MEAN(row)})*0.5+50)`)), table]).choices;
        expect(lifted.settings.conversion).toBe("table");
        expect(lifted.settings.conversionTable).toEqual([
            { min: 0, grade: 70 },
            { min: 20, grade: 75 },
            { min: 60, grade: 88 },
            { min: 90, grade: 99 },
        ]);
        expect(lifted.check).toMatchObject({ same: 500, of: 500 });
    });

    it("reads a grade that is lifted after it is added up", () => {
        const withLater = (...formulas) => {
            const sheet = makeSheet((row) => `=${MEAN(row)}`);
            sheet.rows[1].push(...formulas.map((_, index) => `Step ${index + 1}`));
            sheet.rows.slice(3).forEach((cells, index) => {
                cells.push(...formulas.map((write) => write(index + 4)));
            });
            return read([sheet]).choices[0];
        };
        const lifted = { conversion: "linear", conversionBase: 50, conversionTable: [] };
        const plain = withLater((row) => `=E${row}*0.5+50`);
        expect(plain.settings).toMatchObject({ ...lifted, rounding: "none" });
        expect(plain.check).toMatchObject({ same: 500, of: 500 });
        expect(plain.notes.isUnclear).toBe(false);

        // Rounded, in one step or two, and then a word by the rounded grade.
        for (const steps of [
            [(row) => `=ROUND(E${row}*0.5+50,0)`, (row) => `=IF(F${row}>=75,"Passed","Failed")`],
            [
                (row) => `=E${row}/2+50`,
                (row) => `=ROUND(F${row},0)`,
                (row) => `=IF(G${row}>=75,"Passed","Failed")`,
            ],
        ]) {
            const whole = withLater(...steps);
            expect(whole.settings).toMatchObject({
                ...lifted,
                rounding: "whole",
                passingGrade: 75,
                descriptors: [
                    { min: 0, label: "Failed" },
                    { min: 75, label: "Passed" },
                ],
            });
            expect(whole.notes.isUnclear).toBe(false);
        }
        // Each score lifted from 40, then the grade from 50: 70 for no scores.
        const both = (row) =>
            `=((B${row}/B$3*60+40+C${row}/C$3*60+40)/2*40+(D${row}/D$3*60+40)*60)/100*0.5+50`;
        const [twice] = read([makeSheet(both)]).choices;
        expect(twice.settings).toMatchObject({ conversion: "linear", conversionBase: 70 });
        expect(twice.check).toMatchObject({ same: 500, of: 500 });
    });

    it("says so when a step after the grade isn't one a rule has", () => {
        const choice = (give) => read([makeSheet((row) => give(MEAN(row)))]).choices[0];
        expect(choice((grade) => `=ROUND(${grade},0)`).notes.isUnclear).toBe(false);
        // A curve: every grade moves by a different amount.
        const curved = choice((grade) => `=ROUND(SQRT((${grade})/100)*100,2)`);
        expect(curved.notes.isUnclear || curved.check.same < 500).toBe(true);
        // Two grades after the term's own, which don't agree.
        const sheet = makeSheet((row) => `=${MEAN(row)}`);
        sheet.rows[1].push("Looked up", "Lifted");
        sheet.rows.slice(3).forEach((cells, index) => {
            const grade = `E${index + 4}`;
            cells.push(`=IF(${grade}>=90,98,IF(${grade}>=50,80,60))`, `=${grade}*0.5+50`);
        });
        expect(read([sheet]).choices[0].notes.isUnclear).toBe(true);
        // Rounded down, where a rule rounds to the nearest: a table of 101 rows.
        const down = choice((grade) => `=ROUNDDOWN(${grade},0)`);
        expect(down.settings.conversion).toBe("table");
        expect(down.notes.isUnclear).toBe(false);
    });

    it("leaves out a scale with more rows than a rule can hold", () => {
        const scale = (row) => `=${MEAN(row)}`;
        const sheet = makeSheet(scale);
        sheet.rows[1].push("GPA");
        sheet.rows.slice(3).forEach((cells, index) => {
            cells.push(`=ROUND(5-E${index + 4}/100*4,1)`);
        });
        expect(read([sheet]).choices[0].settings.gradeScale).toHaveLength(41);
        sheet.rows.slice(3).forEach((cells, index) => {
            cells[cells.length - 1] = `=ROUND(8-E${index + 4}/100*7,1)`;
        });
        const [long] = read([sheet]).choices;
        expect(long.settings.gradeScale).toEqual([]);
        expect(long.notes.isUnclear).toBe(true);
    });

    it("allows for a file that rounds on the way", () => {
        // As the DepEd's own sheets do: totals, and percentages and weighted
        // scores to two decimals, which makes 50% measure as 49.99%.
        const works = [20, 15, 25, 30, 10];
        const rows = STUDENTS.map((student, index) => {
            const row = index + 4;
            const percent = (range, top) => `=ROUND(SUM(${range})/SUM(${top})*100,2)`;
            return [
                student,
                ...works.map((most, at) => Math.max(1, most - ((index + at) % 6))),
                ...works.map((most, at) => Math.max(1, most - ((index * 2 + at) % 5))),
                30 + index,
                percent(`B${row}:F${row}`, "B$3:F$3"),
                percent(`G${row}:K${row}`, "G$3:K$3"),
                percent(`L${row}`, "L$3"),
                `=ROUND(M${row}*0.3,2)+ROUND(N${row}*0.5,2)+ROUND(O${row}*0.2,2)`,
            ];
        });
        const numbers = [1, 2, 3, 4, 5];
        const four = Array(4).fill(null);
        const [choice] = read([
            {
                name: "Q1",
                merges: ["B1:F1", "G1:K1"],
                rows: [
                    [null, "WRITTEN WORKS", ...four, "PERFORMANCE TASKS", ...four, "ASSESSMENT"],
                    ["Name", ...numbers, ...numbers, 1, "PS", "PS", "PS", "Initial Grade"],
                    ["HIGHEST POSSIBLE SCORE", ...works, ...works, 50],
                    ...rows,
                ],
            },
        ]).choices;
        expect(weightsOf(choice)).toEqual([
            "Written Works 30",
            "Performance Tasks 50",
            "Assessment 20",
        ]);
        expect(choice.settings.componentTotals).toBe(true);
        expect(choice.check).toMatchObject({ same: 500, of: 500 });
    });

    it("says when the file leaves out the lowest score", () => {
        const items = [10, 20, 60];
        const drop = (row) => `=MAX(B${row}/B$3,C${row}/C$3)*40+D${row}/D$3*60`;
        const [choice] = read([makeSheet(drop, { items })]).choices;
        expect(choice.notes.isLowestDropped).toBe(true);
        expect(choice.check.same).toBeLessThan(choice.check.of);
        const { file, here } = choice.check.example;
        expect(Math.abs(file - here)).toBeGreaterThan(0.1);
    });

    it("leaves a bonus out of the rule and names it", () => {
        const more = { head: ["Bonus"], cells: (row, index) => [index % 3] };
        const [choice] = read([makeSheet((row) => `=${MEAN(row)}+E${row}`, { more })]).choices;
        expect(weightsOf(choice)).toEqual(["Quizzes 40", "Exam 60"]);
        expect(choice.notes.bonus).toEqual(["Bonus"]);
        expect(choice.check).toMatchObject({ same: 500, of: 500 });
    });

    it("says which cell it can't read, and keeps the criteria", () => {
        const odd = (row) => `=PERCENTRANK(B$4:B$11,B${row})+${MEAN(row)}`;
        const [choice] = read([makeSheet(odd)]).choices;
        expect(choice.problem).toEqual({
            kind: "formula",
            cell: expect.stringMatching(/^E\d+$/),
            name: "PERCENTRANK",
        });
        expect(weightsOf(choice)).toEqual(["Quizzes 50", "Exam 50"]);
        expect(choice.check).toBeNull();
    });

    it("takes typed grades' weights from the headings, and checks the file's own students", () => {
        const give = (row, [a, b, c]) => Math.round(((a / 10 + b / 20) / 2) * 40 + (c / 60) * 60);
        const groups = ["Quizzes (40%)", "Exam (60%)"];
        const [choice] = read([makeSheet(give, { groups })]).choices;
        expect(weightsOf(choice)).toEqual(["Quizzes 40", "Exam 60"]);
        expect(choice.notes).toMatchObject({
            isTyped: true,
            hasWeights: true,
            notInFile: ["passingGrade"],
        });
        expect(choice.settings.rounding).toBe("whole");
        expect(choice.check).toMatchObject({ same: 8, of: 8, isOwnStudents: true });

        // The one heading without a percentage has what the others leave.
        const [rest] = read([makeSheet(give, { groups: ["Quizzes (40%)", "Exam"] })]).choices;
        expect(weightsOf(rest)).toEqual(["Quizzes 40", "Exam 60"]);
        expect(rest.notes.hasWeights).toBe(true);

        const [unknown] = read([makeSheet(give)]).choices;
        expect(weightsOf(unknown)).toEqual(["Quizzes 50", "Exam 50"]);
        expect(unknown.notes.hasWeights).toBe(false);
        expect(unknown.check.same).toBeLessThan(8);
    });

    it("says when the final grade isn't the average of the terms", () => {
        const terms = ["Prelim", "Midterm", "Finals"];
        const sheets = (final) => [
            ...terms.map((name) => makeSheet((row) => `=${MEAN(row)}`, { name })),
            {
                name: "Summary",
                rows: [
                    ["Name", ...terms, "Final Grade"],
                    ...STUDENTS.map((_, index) => {
                        const [row, here] = [index + 4, index + 2];
                        return [
                            `=Prelim!A${row}`,
                            ...terms.map((name) => `=${name}!E${row}`),
                            `=${final(here)}`,
                        ];
                    }),
                ],
            },
        ];
        expect(read(sheets((row) => `AVERAGE(B${row}:D${row})`)).finalGrade).toBe("average");
        expect(read(sheets((row) => `ROUND((B${row}+C${row}+D${row})/3,0)`)).finalGrade).toBe(
            "average",
        );
        expect(read(sheets((row) => `B${row}*30%+C${row}*30%+D${row}*40%`)).finalGrade).toBe(
            "other",
        );
    });

    it("gives a choice for each way the sheets are graded", () => {
        const other = (row) => `=(B${row}/B$3+C${row}/C$3)/2*50+D${row}/D$3*50`;
        const { choices } = read([
            makeSheet((row) => `=${MEAN(row)}`, { name: "Prelim" }),
            makeSheet((row) => `=${MEAN(row)}`, { name: "Midterm" }),
            makeSheet(other, { name: "Finals" }),
        ]);
        expect(choices.map(({ labels }) => labels)).toEqual([["Prelim", "Midterm"], ["Finals"]]);
        expect(choices.map(weightsOf)).toEqual([
            ["Quizzes 40", "Exam 60"],
            ["Quizzes 50", "Exam 50"],
        ]);
    });

    it("gives no choice for a file without a class record", () => {
        const { choices, records } = read([{ name: "Notes", rows: [["Nothing here"]] }]);
        expect(choices).toEqual([]);
        expect(records[0].missing).toEqual(["students"]);
    });

    // The same layouts as the finder's test, now for what the grade adds up.
    // Each is graded for 500 students twice, which is slow on a busy computer.
    it("gets every weight right in 100 layouts nobody has seen", { timeout: 20_000 }, () => {
        const wrong = [];
        let count = 0;
        for (let seed = 1; seed <= 100; seed += 1) {
            const { sheets, truth, options } = makeRandomClassRecord(seed);
            // Typed grades have no formulas to read the weights from.
            if (options.kind === "typed") continue;
            count += 1;
            for (const choice of read(sheets).choices) {
                const part =
                    options.terms > 1
                        ? truth.parts.find(({ term }) => choice.labels[0].endsWith(term))
                        : truth.parts[0];
                const shares = new Map();
                for (const { path, effectiveShare } of getRuleLeaves(choice.rule)) {
                    shares.set(path[0], (shares.get(path[0]) ?? 0) + effectiveShare / 100);
                }
                const found = [...shares].map(([name, share]) => `${name} ${share}`);
                const real = part.groups.map(({ name, weight }) => `${name} ${weight}`);
                const isSame = choice.check?.same === 500 && found.join() === real.join();
                if (!isSame) wrong.push({ seed, found, real, check: choice.check });
            }
        }
        expect(wrong).toEqual([]);
        expect(count).toBeGreaterThan(60);
    });
});

describe("findSameRule", () => {
    const [choice] = read([makeSheet((row) => `=${MEAN(row)}`)]).choices;
    const makeRule = (id, quizzes, more = {}, names = ["QUIZZES", "exam"]) => ({
        id,
        ruleName: `Rule ${id}`,
        criteria: [
            { id: "Q", name: names[0], weight: quizzes, children: [] },
            { id: "E", name: names[1], weight: 1 - quizzes, children: [] },
        ],
        effectiveMultipliers: { Q: quizzes, E: 1 - quizzes },
        settings: { emptyTasks: "zero", ...more },
    });

    it("finds the rule with the same criteria, weights and settings", () => {
        const others = [
            makeRule("half", 0.5),
            makeRule("names", 0.4, {}, ["Tests", "Exam"]),
            makeRule("skips", 0.4, { emptyTasks: "skip" }),
            makeRule("totals", 0.4, { componentTotals: true }),
            makeRule("rounds", 0.4, { rounding: "whole" }),
            makeRule("based", 0.4, { conversion: "linear", conversionBase: 50 }),
        ];
        expect(others.map((rule) => findSameRule(choice, [rule]))).toEqual(others.map(() => null));
        // A passing grade the file doesn't show isn't compared.
        const same = makeRule("same", 0.4, { passingGrade: 60 });
        expect(findSameRule(choice, [...others, same])?.id).toBe("same");
    });

    it("doesn't say so of a rule that didn't pass its own check", () => {
        const rule = makeRule("same", 0.4);
        expect(findSameRule(choice, [rule])).toBe(rule);
        const failed = { ...choice, check: { ...choice.check, same: 499 } };
        expect(findSameRule(failed, [rule])).toBeNull();
        expect(findSameRule({ ...choice, check: null }, [rule])).toBeNull();
    });
});
