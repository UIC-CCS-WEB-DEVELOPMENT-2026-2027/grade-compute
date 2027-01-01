// A class with made-up students for the tests of downloading its record, in the
// shape buildRecordWorkbook takes.
import { getSavedCells } from "@/features/professor/lib/record";
import { getSavedMarks } from "@/features/professor/lib/recordAttendance";
import { buildRuleMath, createTree, getRuleLeaves } from "@/lib/rules";
import { getClassTermKeys } from "@/lib/terms";
import { makeImportClass } from "@/test/importClass";
import { makeRandom } from "@/test/randomClassRecord";

// A criterion on its own between two with parts of their own.
const CRITERIA = [
    {
        name: "CO1",
        weight: 40,
        children: [
            { name: "TLA", weight: 30 },
            { name: "AT", weight: 70 },
        ],
    },
    { name: "Exam", weight: 35 },
    {
        name: "CO2",
        weight: 25,
        children: [
            { name: "TLA", weight: 50 },
            { name: "AT", weight: 50 },
        ],
    },
];

export function makeExportRule({ criteria = CRITERIA, settings = {} } = {}) {
    const math = buildRuleMath(createTree(criteria));
    return {
        ruleId: "R1",
        ruleName: "Made-up rule",
        criteria: math.criteria,
        effectiveMultipliers: math.effectiveMultipliers,
        settings,
    };
}

// count made-up students with random scores: most have a score for each task, some
// tasks are empty, and the last student has none. emptyTerms: the terms with no
// tasks. attendance: the class's settings, or null. names: the first students'.
export function makeExportClass({
    seed = 1,
    count = 12,
    rule = makeExportRule(),
    gradingPeriods = "prelim-midterm-finals",
    emptyTerms = [],
    outcomes = [],
    attendance = null,
    names = [],
    ...schoolClass
} = {}) {
    const random = makeRandom(seed);
    const termKeys = getClassTermKeys(gradingPeriods);
    const tasks = termKeys
        .filter((term) => !emptyTerms.includes(term))
        .flatMap((term) =>
            getRuleLeaves(rule).flatMap((leaf) =>
                Array.from({ length: random.between(1, 3) }, (_, index) => ({
                    term,
                    criterionKey: leaf.id,
                    title: `${leaf.path.join(" ")} ${index + 1}`,
                    maxScore: random.pick([7, 10, 15, 30, 50, 100]),
                })),
            ),
        )
        .map((task, index) => ({ id: index + 1, ...task }));
    const students = Array.from({ length: count }, (_, index) => ({
        id: 901 + index,
        name: names[index] ?? `Student ${String(index + 1).padStart(3, "0")}`,
    }));
    const scores = {};
    for (const { id } of students.slice(0, -1)) {
        for (const task of tasks) {
            if (random.chance(0.85)) {
                scores[`${id}:${task.id}`] = random.between(0, task.maxScore);
            }
        }
    }
    const made = makeImportClass({ rule, tasks, scores, students, gradingPeriods });
    const sessions = attendance
        ? termKeys.flatMap((term, at) =>
              ["03", "10", "17", "24"].map((day, index) => ({
                  id: at * 10 + index + 1,
                  term,
                  heldOn: `2026-${["08", "10", "11"][at]}-${day}`,
                  marks: Object.fromEntries(
                      students.flatMap(({ id }) =>
                          random.chance(0.9)
                              ? [[id, random.pick(["present", "present", "late", "absent"])]]
                              : [],
                      ),
                  ),
              })),
          )
        : [];
    return {
        schoolClass: {
            id: 1,
            subjectCode: "CS301",
            programSection: "BSCS-3A",
            subjectName: "Software Engineering",
            semester: "first",
            academicYear: "2026-2027",
            gradingPeriods,
            rule,
            courseOutcomes: outcomes,
            attendance,
            ...schoolClass,
        },
        tasks: made.tasks,
        roster: made.roster,
        savedCells: getSavedCells(made.roster),
        sessions,
        savedMarks: getSavedMarks(sessions),
    };
}
