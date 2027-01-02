import { describe, expect, it } from "vitest";
import { buildImport } from "@/features/professor/import/lib/buildImport";
import { matchFile } from "@/features/professor/import/lib/matchFile";
import { readRecords } from "@/features/professor/import/lib/readRecords";
import { getRecordTasks } from "@/features/professor/lib/record";
import { getRepeatedTitles } from "@/features/professor/lib/taskNames";
import { buildRuleMath, createTree } from "@/lib/rules";
import { STUDENTS as COLLEGE_STUDENTS, collegeSheets } from "@/test/classRecordFiles";
import { makeImportClass, saveImport } from "@/test/importClass";
import { makeTermSheet } from "@/test/importFiles";
import { makeWorkbook } from "@/test/workbook";

const makeRule = (criteria) => buildRuleMath(createTree(criteria));
const outcome = (name) => ({
    name,
    weight: 1,
    children: [
        { name: "TLA", weight: 30 },
        { name: "AT", weight: 70 },
    ],
});
// CO 1 to CO 4, each with TLA and AT.
const OUTCOMES = makeRule(["CO 1", "CO 2", "CO 3", "CO 4"].map(outcome));
const SIMPLE = makeRule([
    { name: "Quizzes", weight: 40 },
    { name: "Exam", weight: 60 },
]);
const leafOf = ({ leaves }, text) => leaves.find(({ path }) => path.join("/") === text).id;

const STUDENTS = ["Santos, Ana", "Cruz, Ben", "Reyes, Carla", "Diaz, Dino", "Lim, Ella"];
const atsOf = (...counts) =>
    counts.map((count, index) => [
        `CO ${index + 1}`,
        Array.from({ length: count }, (_, at) => [`AT${at + 1}`, 10 + index * 10 + at]),
    ]);
// Scores that are all different: 1 to the number of items, never the same for
// two tasks beside each other.
const scoresFor = (groups, index) => {
    const tasks = groups.flatMap(([, list]) => list);
    return tasks.map(([, most], at) => ((index * 3 + at * 5) % most) + 1);
};
const makeSheet = (name, groups, students = STUDENTS) =>
    makeTermSheet(
        name,
        groups,
        students.map((student, index) => [student, scoresFor(groups, index)]),
    );
const readSheets = (...sheets) => readRecords(makeWorkbook(sheets));

const namesOf = (match, part = 0) =>
    match.parts[part].tasks.map(({ title, name, state }) => `${title} ${state} ${name}`);
const waiting = (match) =>
    match.conflicts.filter(({ answer }) => !answer).map(({ type, title }) => `${type} ${title}`);
const withAnswers = (answers, more) => ({ terms: {}, added: [], answers, ...more });

describe("the tasks and the scores", () => {
    const QUIZZES = [
        [
            "Quizzes",
            [
                ["Quiz 1", 10],
                ["Quiz 2", 20],
            ],
        ],
        ["Exam", [["Exam", 50]]],
    ];

    it("adds new tasks with each score on its own student, in any order", () => {
        const classData = makeImportClass({ rule: SIMPLE, students: ["Ben Cruz", "Ana Santos"] });
        const match = matchFile(
            readSheets(
                makeTermSheet("Prelim", QUIZZES, [
                    ["Santos, Ana", [9, 18, 45]],
                    ["CRUZ, Ben", [8, null, 40]],
                    ["Reyes, Carla", [7, 15, 35]],
                ]),
            ),
            classData,
        );
        expect(match.conflicts).toEqual([]);
        expect(match.students.map(({ state }) => state)).toEqual([
            "matched",
            "matched",
            "notJoined",
        ]);
        const { edits, counts, terms } = buildImport(match);
        expect(counts).toMatchObject({ scores: 5, newTasks: 3, changedTasks: 0 });
        expect(terms).toEqual(["prelim"]);
        expect(edits.newTasks).toEqual([
            { key: "new-1", term: "prelim", criterionKey: leafOf(classData, "Quizzes") },
            { key: "new-2", term: "prelim", criterionKey: leafOf(classData, "Quizzes") },
            { key: "new-3", term: "prelim", criterionKey: leafOf(classData, "Exam") },
        ]);
        expect(edits.tasks).toEqual({
            "new-1": { title: "Quiz 1", maxScore: "10" },
            "new-2": { title: "Quiz 2", maxScore: "20" },
            "new-3": { title: "Exam", maxScore: "50" },
        });
        expect(edits.scores).toEqual({
            "902:new-1": "9",
            "902:new-2": "18",
            "902:new-3": "45",
            "901:new-1": "8",
            "901:new-3": "40",
        });
        expect(edits.nextKey).toBe(4);
    });

    it("finds a task by its name, with a new column in the middle", () => {
        const first = readSheets(makeSheet("Prelim", QUIZZES));
        const classData = makeImportClass({ rule: SIMPLE, students: STUDENTS });
        const saved = saveImport(classData, buildImport(matchFile(first, classData)).edits);
        const groups = [
            [
                "Quizzes",
                [
                    ["quiz.1", 10],
                    ["Seatwork", 5],
                    ["Quiz 2", 20],
                ],
            ],
            ["Exam", [["Exam", 50]]],
        ];
        const rows = STUDENTS.map((student, index) => {
            const [one, two, exam] = scoresFor(QUIZZES, index);
            return [student, [one, 5, two, exam]];
        });
        const match = matchFile(readSheets(makeTermSheet("Prelim", groups, rows)), saved);
        expect(namesOf(match)).toEqual([
            "quiz.1 existing Quiz 1",
            "Seatwork new Seatwork",
            "Quiz 2 existing Quiz 2",
            "Exam existing Exam",
        ]);
        expect(match.conflicts).toEqual([]);
        expect(buildImport(match).counts).toMatchObject({
            scores: 5,
            newTasks: 1,
            changedTasks: 0,
        });
    });

    it("has nothing to import the second time", () => {
        const records = readSheets(makeSheet("Prelim", QUIZZES), makeSheet("Finals", QUIZZES));
        const classData = makeImportClass({ rule: SIMPLE, students: STUDENTS });
        const first = buildImport(matchFile(records, classData));
        expect(first.counts.newTasks).toBe(6);
        expect(first.terms).toEqual(["prelim", "finals"]);
        const again = buildImport(matchFile(records, saveImport(classData, first.edits)));
        expect(again.counts).toMatchObject({ scores: 0, newTasks: 0, changedTasks: 0 });
        expect(again.terms).toEqual([]);
    });

    it("never clears a score, and asks about one that differs", () => {
        const classData = makeImportClass({
            rule: SIMPLE,
            students: ["Ana Santos", "Ben Cruz"],
            tasks: [{ id: 7, title: "Exam", term: "prelim", criterionKey: "c9", maxScore: 50 }],
            scores: { "901:7": 41, "902:7": 30 },
        });
        classData.recordTasks[0].criterionKey = leafOf(classData, "Exam");
        const sheet = makeTermSheet("Prelim", QUIZZES, [
            ["Santos, Ana", [9, 18, 45]],
            ["Cruz, Ben", [8, 17, null]],
            ["Reyes, Carla", [7, 15, 35]],
        ]);
        const match = matchFile(readSheets(sheet), classData);
        expect(match.conflicts).toHaveLength(1);
        const [conflict] = match.conflicts;
        expect(conflict).toMatchObject({
            kind: "scores",
            type: "score",
            title: "Ana Santos",
            taskName: "Exam",
            maxScore: 50,
            saved: 41,
            given: "45",
            answer: null,
        });
        expect(buildImport(match).edits.scores).not.toHaveProperty("901:7");
        const answer = (action) =>
            buildImport(
                matchFile(readSheets(sheet), classData, withAnswers({ [conflict.id]: { action } })),
            );
        expect(answer("use").edits.scores["901:7"]).toBe("45");
        expect(answer("keep").edits.scores).not.toHaveProperty("901:7");
        expect(answer("keep").edits.scores).not.toHaveProperty("902:7");
    });

    it.each([
        [12, "12"],
        [7.5, "7.5"],
        [-1, "-1"],
        ["INC", "INC"],
    ])("asks about a score of %s out of 10", (given, text) => {
        const classData = makeImportClass({ rule: SIMPLE, students: ["Ana Santos"] });
        const rows = [
            ["Santos, Ana", [given, 18, 45]],
            ["Cruz, Ben", [8, 17, 30]],
            ["Reyes, Carla", [7, 15, 35]],
        ];
        const records = readSheets(makeTermSheet("Prelim", QUIZZES, rows));
        const match = matchFile(records, classData);
        expect(match.conflicts).toHaveLength(1);
        const [{ id, type, given: shown }] = match.conflicts;
        expect([type, shown]).toEqual(["badScore", text]);
        const scoreWith = (answer) => {
            const next = matchFile(records, classData, withAnswers({ [id]: answer }));
            return [waiting(next).length, buildImport(next).edits.scores["901:new-1"]];
        };
        expect(scoreWith({ action: "type", value: "7" })).toEqual([0, "7"]);
        expect(scoreWith({ action: "leave" })).toEqual([0, undefined]);
        expect(scoreWith({ action: "type", value: "11" })).toEqual([1, undefined]);
        expect(scoreWith({ action: "use" })).toEqual([1, undefined]);
    });

    it("asks about a cell with an error", () => {
        const sheet = makeTermSheet("Prelim", QUIZZES, [
            ["Santos, Ana", ["=1/0", 18, 45]],
            ["Cruz, Ben", [8, 17, 30]],
            ["Reyes, Carla", [7, 15, 35]],
        ]);
        const classData = makeImportClass({ rule: SIMPLE, students: ["Ana Santos"] });
        const [conflict] = matchFile(readSheets(sheet), classData).conflicts;
        expect(conflict.given).toBe("#DIV/0!");
    });

    it("leaves out a task with no scores yet until it is ticked", () => {
        const sheet = makeTermSheet(
            "Prelim",
            QUIZZES,
            STUDENTS.map((student) => [student, [5, null, 30]]),
        );
        const classData = makeImportClass({ rule: SIMPLE, students: STUDENTS });
        const match = matchFile(readSheets(sheet), classData);
        expect(namesOf(match)[1]).toBe("Quiz 2 empty Quiz 2");
        expect(buildImport(match).counts.newTasks).toBe(2);
        const added = [match.parts[0].tasks[1].id];
        const ticked = matchFile(readSheets(sheet), classData, withAnswers({}, { added }));
        expect(namesOf(ticked)[1]).toBe("Quiz 2 new Quiz 2");
        expect(buildImport(ticked).counts).toMatchObject({ newTasks: 3, scores: 10 });
    });

    it("asks when the number of items differs, and says what it touches", () => {
        const classData = makeImportClass({ rule: SIMPLE, students: STUDENTS });
        const records = readSheets(makeSheet("Prelim", QUIZZES));
        const saved = saveImport(classData, buildImport(matchFile(records, classData)).edits);
        const changed = readSheets(
            makeTermSheet(
                "Prelim",
                [
                    [
                        "Quizzes",
                        [
                            ["Quiz 1", 15],
                            ["Quiz 2", 20],
                        ],
                    ],
                    QUIZZES[1],
                ],
                STUDENTS.map((student, index) => [student, scoresFor(QUIZZES, index)]),
            ),
        );
        const match = matchFile(changed, saved);
        expect(match.conflicts).toHaveLength(1);
        const [conflict] = match.conflicts;
        expect(conflict).toMatchObject({
            type: "items",
            title: "Quiz 1",
            saved: 10,
            given: 15,
            savedScores: 5,
            savedAbove: 0,
        });
        const counts = (action) =>
            buildImport(matchFile(changed, saved, withAnswers({ [conflict.id]: { action } })));
        expect(counts("keep").edits.tasks).toEqual({});
        expect(Object.values(counts("use").edits.tasks)).toEqual([{ maxScore: "15" }]);
        expect(counts("use").counts.changedTasks).toBe(1);
    });

    it("asks for the number of items a new task doesn't have", () => {
        const groups = [
            [
                "Quizzes",
                [
                    ["Quiz 1", 10],
                    ["Quiz 2", 7.5],
                    ["Quiz 3", null],
                ],
            ],
            QUIZZES[1],
        ];
        const rows = STUDENTS.map((student, index) => [student, [5, 6, 4 + index, 30]]);
        const records = readSheets(makeTermSheet("Prelim", groups, rows));
        const classData = makeImportClass({ rule: SIMPLE, students: STUDENTS });
        const match = matchFile(records, classData);
        expect(waiting(match)).toEqual(["noItems Quiz 2", "noItems Quiz 3"]);
        expect(match.conflicts[1].highest).toBe(8);
        const [two, three] = match.conflicts.map(({ id }) => id);
        const next = matchFile(
            records,
            classData,
            withAnswers({ [two]: { action: "leave" }, [three]: { action: "type", value: "20" } }),
        );
        expect(waiting(next)).toEqual([]);
        expect(namesOf(next)).toEqual([
            "Quiz 1 new Quiz 1",
            "Quiz 2 left Quiz 2",
            "Quiz 3 new Quiz 3",
            "Exam new Exam",
        ]);
        expect(buildImport(next).edits.tasks["new-2"]).toEqual({ title: "Quiz 3", maxScore: "20" });
        // One that can't be a number of items is still asked.
        const zero = withAnswers({ [three]: { action: "type", value: "0" } });
        expect(waiting(matchFile(records, classData, zero))).toHaveLength(2);
    });

    it("takes the tasks of a file for a class with no students", () => {
        const classData = makeImportClass({ rule: SIMPLE, students: [] });
        const match = matchFile(readSheets(makeSheet("Prelim", QUIZZES)), classData);
        expect(buildImport(match).counts).toMatchObject({
            scores: 0,
            newTasks: 3,
            changedTasks: 0,
        });
    });

    it("asks nothing about a close name with no scores", () => {
        const classData = makeImportClass({ rule: SIMPLE, students: ["Ana Santos"] });
        const match = (scores) =>
            matchFile(
                readSheets(
                    makeTermSheet("Prelim", QUIZZES, [
                        ["Santos, Ana M.", scores],
                        ["Reyes, Carla", [7, 15, 35]],
                    ]),
                ),
                classData,
            );
        expect(waiting(match([null, null, null]))).toEqual([]);
        expect(waiting(match([null, 0, null]))).toEqual(["student Santos, Ana M."]);
    });

    it("imports nothing into a finalized term", () => {
        const classData = makeImportClass({
            rule: SIMPLE,
            students: STUDENTS,
            closedTerms: ["prelim"],
        });
        const records = readSheets(makeSheet("Prelim", QUIZZES), makeSheet("Midterm", QUIZZES));
        const match = matchFile(records, classData);
        expect(match.parts.map(({ state }) => state)).toEqual(["finalized", "ready"]);
        expect(buildImport(match).terms).toEqual(["midterm"]);
    });
});

describe("the criteria", () => {
    const GROUPS = [
        [
            "Recitation",
            [
                ["Week 1", 10],
                ["Week 2", 10],
            ],
        ],
        ["Exam", [["Exam", 50]]],
    ];

    it("asks where a group goes, once for all its tasks", () => {
        const records = readSheets(makeSheet("Prelim", GROUPS));
        const classData = makeImportClass({ rule: SIMPLE, students: STUDENTS });
        const match = matchFile(records, classData);
        expect(match.conflicts).toHaveLength(1);
        const [conflict] = match.conflicts;
        expect(conflict).toMatchObject({
            type: "group",
            title: "Recitation",
            tasks: ["Week 1", "Week 2"],
            suggested: [],
            others: [{ name: "Quizzes" }, { name: "Exam" }],
        });
        expect(buildImport(match).counts.newTasks).toBe(1);

        const quizzes = leafOf(classData, "Quizzes");
        const pick = withAnswers({ [conflict.id]: { action: "pick", value: quizzes } });
        const picked = buildImport(matchFile(records, classData, pick));
        expect(picked.edits.newTasks.map(({ criterionKey }) => criterionKey)).toEqual([
            quizzes,
            quizzes,
            leafOf(classData, "Exam"),
        ]);
        const leave = withAnswers({ [conflict.id]: { action: "leave" } });
        expect(namesOf(matchFile(records, classData, leave))[0]).toBe("Week 1 left Week 1");
    });

    it("finds them all in a college record, in a rule with one more level on top", () => {
        const outcomes = ["CO1", "CO2", "CO3"].map(outcome);
        const classData = makeImportClass({
            rule: makeRule([
                { name: "Course outcomes", weight: 70, children: outcomes },
                { name: "Exam", weight: 30 },
            ]),
            students: COLLEGE_STUDENTS,
        });
        const match = matchFile(readSheets(...collegeSheets()), classData);
        expect(match.conflicts).toEqual([]);
        expect(
            match.parts.map(({ term, tasks }) => [
                term,
                tasks.map(({ name, leaf }) => `${name} ${leaf.path.join("/")}`),
            ]),
        ).toEqual(
            ["prelim", "midterm", "finals"].map((term) => [
                term,
                [
                    "TLA.1 Course outcomes/CO1/TLA",
                    "TLA.2 Course outcomes/CO1/TLA",
                    "TLA.3 Course outcomes/CO1/TLA",
                    "AT.1 Course outcomes/CO1/AT",
                    "AT.2 Course outcomes/CO1/AT",
                    "TLA.4 Course outcomes/CO2/TLA",
                    "TLA.5 Course outcomes/CO2/TLA",
                    "AT.3 Course outcomes/CO2/AT",
                    "AT.4 Course outcomes/CO2/AT",
                    "AT.5 Course outcomes/CO2/AT",
                    "TLA.6 Course outcomes/CO3/TLA",
                    "TLA.7 Course outcomes/CO3/TLA",
                    "AT.6 Course outcomes/CO3/AT",
                    "AT.7 Course outcomes/CO3/AT",
                    "Exam Exam",
                ],
            ]),
        );
    });

    it("asks about the TLAs and the ATs of one heading apart", () => {
        const rule = makeRule([
            { name: "Activities", weight: 30 },
            { name: "Tests", weight: 70 },
        ]);
        const classData = makeImportClass({ rule, students: STUDENTS });
        const groups = [
            [
                "CO 1",
                [
                    ["TLA 1", 10],
                    ["TLA 2", 10],
                    ["AT 1", 20],
                    ["AT 2", 20],
                ],
            ],
            ["Tests", [["Exam", 50]]],
        ];
        const match = matchFile(readSheets(makeSheet("Prelim", groups)), classData);
        expect(match.conflicts.map(({ title, tasks }) => [title, tasks])).toEqual([
            ["CO 1 › TLA", ["TLA 1", "TLA 2"]],
            ["CO 1 › AT", ["AT 1", "AT 2"]],
        ]);
    });

    it("remembers it on the next import, from the tasks the class has", () => {
        const classData = makeImportClass({ rule: SIMPLE, students: STUDENTS });
        const records = readSheets(makeSheet("Prelim", GROUPS));
        const [{ id }] = matchFile(records, classData).conflicts;
        const quizzes = leafOf(classData, "Quizzes");
        const pick = withAnswers({ [id]: { action: "pick", value: quizzes } });
        const saved = saveImport(classData, buildImport(matchFile(records, classData, pick)).edits);
        const more = [
            [
                "Recitation",
                [
                    ["Week 1", 10],
                    ["Week 2", 10],
                    ["Week 3", 10],
                ],
            ],
            GROUPS[1],
        ];
        const rows = STUDENTS.map((student, index) => {
            const [one, two, exam] = scoresFor(GROUPS, index);
            return [student, [one, two, 9, exam]];
        });
        const match = matchFile(readSheets(makeTermSheet("Prelim", more, rows)), saved);
        expect(match.conflicts).toEqual([]);
        expect(match.parts[0].tasks[2]).toMatchObject({ state: "new", name: "Week 3" });
        expect(match.parts[0].tasks[2].leaf.id).toBe(quizzes);
    });

    it("doesn't follow a group whose tasks the class has in two criteria", () => {
        const both = makeImportClass({ rule: SIMPLE });
        const classData = makeImportClass({
            rule: SIMPLE,
            students: STUDENTS,
            tasks: ["Quizzes", "Exam"].map((name, index) => ({
                id: 1 + index,
                title: `Week ${1 + index}`,
                term: "prelim",
                criterionKey: leafOf(both, name),
                maxScore: 10,
            })),
        });
        const weeks = [1, 2, 3].map((number) => [`Week ${number}`, 10]);
        const match = matchFile(
            readSheets(makeSheet("Prelim", [["Recitation", weeks], GROUPS[1]])),
            classData,
        );
        expect(namesOf(match).slice(0, 3)).toEqual([
            "Week 1 existing Week 1",
            "Week 2 existing Week 2",
            "Week 3 noPlace Week 3",
        ]);
    });

    it("says when the rule has no place for a group", () => {
        const groups = [
            [
                "Quizzes",
                [
                    ["Quiz 1", 10],
                    ["Quiz 2", 10],
                ],
            ],
            ...GROUPS,
        ];
        const classData = makeImportClass({ rule: SIMPLE, students: STUDENTS });
        const match = matchFile(readSheets(makeSheet("Prelim", groups)), classData);
        expect(match.conflicts).toEqual([]);
        expect(namesOf(match).slice(2, 4)).toEqual([
            "Week 1 noPlace Week 1",
            "Week 2 noPlace Week 2",
        ]);
        expect(buildImport(match).counts.newTasks).toBe(3);
    });
});

describe("tasks under a criterion the rule no longer has", () => {
    const groups = [
        [
            "Quizzes",
            [
                ["Quiz 1", 10],
                ["Quiz 2", 20],
            ],
        ],
        ["Exam", [["Exam", 50]]],
    ];
    const classData = makeImportClass({
        rule: SIMPLE,
        students: STUDENTS,
        tasks: [
            { id: 1, title: "Quiz 1", term: "prelim", criterionKey: "AT", maxScore: 10 },
            { id: 2, title: "Exam", term: "prelim", criterionKey: "gone", maxScore: 50 },
            { id: 3, title: "Essay", term: "midterm", criterionKey: "gone", maxScore: 50 },
        ],
        scores: { "901:1": 4, "901:2": 30 },
    });
    const records = readSheets(makeSheet("Prelim", groups));

    it("aren't the file's tasks, whose taken names go on from theirs", () => {
        const match = matchFile(records, classData);
        expect(match.conflicts).toEqual([]);
        expect(namesOf(match)).toEqual([
            "Quiz 1 new Quiz 2",
            "Quiz 2 new Quiz 3",
            "Exam new Exam 2",
        ]);
        expect(match.parts[0].tasks.map(({ isRenamed }) => isRenamed)).toEqual([true, true, true]);
        expect(match.parts[0].hidden).toEqual(["Quiz 1", "Exam"]);
        const { edits, counts } = buildImport(match);
        expect(counts).toMatchObject({ scores: 15, newTasks: 3, changedTasks: 0 });
        expect(getRepeatedTitles(getRecordTasks(classData.tasks, edits))).toEqual({});
    });

    it("are left alone when the file comes again, which finds its own", () => {
        const { edits } = buildImport(matchFile(records, classData));
        const again = matchFile(records, saveImport(classData, edits));
        expect(again.conflicts).toEqual([]);
        expect(buildImport(again).counts).toMatchObject({
            scores: 0,
            newTasks: 0,
            changedTasks: 0,
        });
    });

    it("aren't the reason when the file repeats the name itself", () => {
        const other = makeImportClass({
            rule: OUTCOMES,
            students: STUDENTS,
            tasks: [{ id: 1, title: "AT1", term: "prelim", criterionKey: "gone", maxScore: 10 }],
        });
        const match = matchFile(readSheets(makeSheet("Prelim", atsOf(1, 1))), other);
        expect(namesOf(match)).toEqual(["AT1 new AT2", "AT1 new AT3"]);
        expect(match.parts[0].tasks.map(({ isTaken }) => isTaken)).toEqual([false, false]);
    });

    it("don't rename a task whose name they don't have", () => {
        const other = makeImportClass({
            ...classData,
            tasks: classData.tasks.filter(({ id }) => id === 2),
            scores: {},
            students: STUDENTS,
        });
        expect(namesOf(matchFile(records, other))).toEqual([
            "Quiz 1 new Quiz 1",
            "Quiz 2 new Quiz 2",
            "Exam new Exam 2",
        ]);
    });

    it("say so when the place of one with a taken name isn't sure", () => {
        const { edits } = buildImport(matchFile(records, classData));
        const saved = saveImport(classData, edits);
        const longer = [["Quizzes", [["Quiz 1", 15], groups[0][1][1]]], groups[1]];
        const match = matchFile(readSheets(makeSheet("Prelim", longer)), saved);
        expect(waiting(match)).toContain("place Quiz 1");
        expect(match.conflicts[0].text).toBe(
            "Your class has this name under a criterion its rule no longer has, so it was matched by its place. It has 15 items in your file and 10 in your class.",
        );
    });
});

describe("names the file repeats", () => {
    const classData = makeImportClass({ rule: OUTCOMES, students: STUDENTS });
    const start = (groups) => {
        const match = matchFile(readSheets(makeSheet("Prelim", groups)), classData);
        return { match, saved: saveImport(classData, buildImport(match).edits) };
    };
    // A sheet like another, with a task put in at a place.
    const addTask = (groups, outcomeAt, task, scores) => {
        const next = groups.map(([name, list], at) => [
            name,
            at === outcomeAt ? [...list, task] : list,
        ]);
        const at = groups.slice(0, outcomeAt + 1).flatMap(([, list]) => list).length;
        return makeTermSheet(
            "Prelim",
            next,
            STUDENTS.map((student, index) => {
                const old = scoresFor(groups, index);
                return [student, [...old.slice(0, at), scores, ...old.slice(at)]];
            }),
        );
    };

    it("numbers AT1 and AT2 under four outcomes AT1 to AT8", () => {
        const { match } = start(atsOf(2, 2, 2, 2));
        expect(match.conflicts).toEqual([]);
        expect(match.parts[0].tasks.map(({ name }) => name)).toEqual(
            [1, 2, 3, 4, 5, 6, 7, 8].map((number) => `AT${number}`),
        );
        expect(match.parts[0].tasks.map(({ isRenamed }) => isRenamed)).toEqual([
            false,
            false,
            ...Array(6).fill(true),
        ]);
        expect(match.parts[0].tasks[2].leaf.path).toEqual(["CO 2", "AT"]);
    });

    it("finds them by their place the next time, and names a new one AT9", () => {
        const groups = atsOf(2, 2, 2, 2);
        const { saved } = start(groups);
        const again = matchFile(readSheets(makeSheet("Prelim", groups)), saved);
        expect(buildImport(again).counts).toMatchObject({
            scores: 0,
            newTasks: 0,
            changedTasks: 0,
        });

        const match = matchFile(readSheets(addTask(groups, 0, ["AT3", 12], 7)), saved);
        expect(match.conflicts).toEqual([]);
        expect(namesOf(match)).toEqual([
            "AT1 existing AT1",
            "AT2 existing AT2",
            "AT3 new AT9",
            "AT1 existing AT3",
            "AT2 existing AT4",
            "AT1 existing AT5",
            "AT2 existing AT6",
            "AT1 existing AT7",
            "AT2 existing AT8",
        ]);
        expect(buildImport(match).counts).toMatchObject({
            scores: 5,
            newTasks: 1,
            changedTasks: 0,
        });
    });

    it("asks when a task was deleted in the class since", () => {
        const groups = atsOf(2, 2);
        const { saved } = start(groups);
        // AT1 is gone, so the class's first AT under CO 1 is the file's second.
        const left = makeImportClass({
            ...saved,
            students: saved.roster.map(({ id, name }) => ({ id, name })),
            tasks: saved.tasks.filter(({ title }) => title !== "AT1"),
        });
        const records = readSheets(makeSheet("Prelim", groups));
        const match = matchFile(records, left);
        expect(waiting(match)).toEqual(["place AT1"]);
        const [conflict] = match.conflicts;
        expect(conflict.text).toContain("It has 10 items in your file and 11 in your class.");
        expect(conflict.suggested.map(({ name }) => name)).toEqual(["AT2"]);

        // As a new task, the second one finds its own again.
        const asNew = matchFile(records, left, withAnswers({ [conflict.id]: { action: "new" } }));
        expect(waiting(asNew)).toEqual([]);
        expect(namesOf(asNew)).toEqual([
            "AT1 new AT5",
            "AT2 existing AT2",
            "AT1 existing AT3",
            "AT2 existing AT4",
        ]);
        expect(buildImport(asNew).counts).toMatchObject({
            scores: 5,
            newTasks: 1,
            changedTasks: 0,
        });
    });

    it("asks when most of the scores are different", () => {
        const groups = [
            [
                "CO 1",
                [
                    ["AT1", 20],
                    ["AT2", 20],
                ],
            ],
            [
                "CO 2",
                [
                    ["AT1", 20],
                    ["AT2", 20],
                ],
            ],
        ];
        const { saved } = start(groups);
        const moved = groups.map(([name]) => [
            name,
            [
                ["AT1", 20],
                ["AT2", 20],
                ["AT3", 20],
            ],
        ]);
        // A new one came first under CO 1.
        const sheet = makeTermSheet(
            "Prelim",
            moved,
            STUDENTS.map((student, index) => {
                const [one, two, three, four] = scoresFor(groups, index);
                return [student, [20, one, two, three, four, null]];
            }),
        );
        const match = matchFile(readSheets(sheet), saved);
        const places = match.conflicts.filter(({ type }) => type === "place");
        expect(places.map(({ title }) => title)).toEqual(["AT1", "AT2"]);
        expect(places[0].text).toContain("Most of its scores are different");
        const asNew = matchFile(
            readSheets(sheet),
            saved,
            withAnswers({ [places[0].id]: { action: "new" } }),
        );
        expect(waiting(asNew)).toEqual([]);
        expect(buildImport(asNew).counts).toMatchObject({
            scores: 5,
            newTasks: 1,
            changedTasks: 0,
        });
    });

    it("takes the task the professor chooses, and no other one takes it too", () => {
        const groups = atsOf(2, 2);
        const { saved } = start(groups);
        const other = saved.recordTasks.find(({ title }) => title === "AT4");
        const changed = groups.map(([name, list], at) => [
            name,
            list.map(([title, most], index) => [title, at === 0 && index === 0 ? 30 : most]),
        ]);
        const records = readSheets(makeSheet("Prelim", changed));
        const [conflict] = matchFile(records, saved).conflicts;
        const pick = withAnswers({ [conflict.id]: { action: "pick", value: other.ref } });
        const match = matchFile(records, saved, pick);
        expect(match.parts[0].tasks[0]).toMatchObject({ state: "existing", ref: other.ref });
        expect(match.parts[0].tasks.filter(({ ref }) => ref === other.ref)).toHaveLength(1);
        expect(waiting(match)).toContain("items AT4");
    });

    it("gives one with no scores yet no number until it is ticked", () => {
        const groups = atsOf(2, 2);
        const sheet = makeTermSheet(
            "Prelim",
            groups,
            STUDENTS.map((student, index) => {
                const [one, , three, four] = scoresFor(groups, index);
                return [student, [one, null, three, four]];
            }),
        );
        const match = matchFile(readSheets(sheet), classData);
        expect(namesOf(match)).toEqual([
            "AT1 new AT1",
            "AT2 empty AT2",
            "AT1 new AT2",
            "AT2 new AT3",
        ]);
        // The next import still finds each one.
        const saved = saveImport(classData, buildImport(match).edits);
        const again = matchFile(readSheets(sheet), saved);
        expect(waiting(again)).toEqual([]);
        expect(buildImport(again).counts).toMatchObject({
            scores: 0,
            newTasks: 0,
            changedTasks: 0,
        });
    });

    it("doesn't take one with no scores for the class's task after it", () => {
        // AT1 has no scores yet, so the class's only AT under CO 1 is the file's AT2.
        const groups = atsOf(2, 2).map(([name, list]) => [
            name,
            list.map(([title]) => [title, 20]),
        ]);
        const sheet = makeTermSheet(
            "Prelim",
            groups,
            STUDENTS.map((student, index) => {
                const [, two, three, four] = scoresFor(groups, index);
                return [student, [null, two, three, four]];
            }),
        );
        const match = matchFile(readSheets(sheet), classData);
        const saved = saveImport(classData, buildImport(match).edits);
        const again = matchFile(readSheets(sheet), saved);
        expect(namesOf(again)).toEqual([
            "AT1 empty AT1",
            "AT2 existing AT1",
            "AT1 existing AT2",
            "AT2 existing AT3",
        ]);
        expect(waiting(again)).toEqual([]);
        expect(buildImport(again).counts).toMatchObject({
            scores: 0,
            newTasks: 0,
            changedTasks: 0,
        });
    });

    it("keeps the names that don't repeat", () => {
        const groups = [
            [
                "CO 1",
                [
                    ["TLA.1", 10],
                    ["Case study", 20],
                    ["AT 1", 30],
                ],
            ],
            [
                "CO 2",
                [
                    ["TLA.2", 10],
                    ["AT 1", 30],
                    ["AT 2", 30],
                ],
            ],
        ];
        const { match } = start(groups);
        const names = match.parts[0].tasks.filter(({ state }) => state === "new");
        expect(names.map(({ name }) => name)).toEqual(["TLA.1", "AT 1", "TLA.2", "AT 2", "AT 3"]);
    });
});

describe("large files", () => {
    it("counts the tasks a save would take", () => {
        const groups = (name) => [
            [name, Array.from({ length: 52 }, (_, index) => [`${name} ${index + 1}`, 10])],
            ["Exam", [["Exam", 50]]],
        ];
        const classData = makeImportClass({ rule: SIMPLE, students: STUDENTS });
        const records = readSheets(
            makeSheet("Prelim", groups("Quiz")),
            makeSheet("Midterm", groups("Quiz")),
        );
        const { counts } = buildImport(matchFile(records, classData));
        expect(counts).toMatchObject({ newTasks: 106, scores: 530 });
    });
});
