// What the rule editor starts from after "Make a rule from a file", with the
// sentences shown on top of it (spec/roles/professor.md §12).
import { formatList } from "@/lib/format";

const show = (grade) => String(Math.round(grade * 100) / 100);

// "It gives the same grades …", from the check of a rule made from formulas.
function describeCheck({ check, notes }) {
    if (!check) return ["It couldn't be checked against your file.", "Check it before you save."];
    const { same, of, example } = check;
    const isSame = same === of;
    if (isSame && !notes.bonus.length && !notes.isUnclear) {
        return ["It gives the same grades as your file."];
    }
    if (isSame && !notes.isUnclear) {
        return [
            `Without the bonus (${formatList(notes.bonus)}), it gives the same grades as your file.`,
            "A rule can't hold a bonus.",
        ];
    }
    if (isSame) {
        return [
            "It adds up the scores as your file does, but CompUGrade couldn't follow what your file does with the grade after that.",
            "Check the grading settings before you save.",
        ];
    }
    return [
        `It gives the same grades as your file for ${same} of ${of} made-up students.`,
        `For example, scores that give ${show(example.file)} in your file give ${show(example.here)} here.`,
        "Check it before you save.",
    ];
}

const PROBLEMS = {
    formula: ({ cell, name }) =>
        `Cell ${cell} uses ${name}, which CompUGrade can't read. The criteria are filled in; type their weights.`,
    weights: () =>
        "Its formulas give no grade for made-up scores. The criteria are filled in; type their weights.",
    items: () =>
        "Its highest scores weren't found, so its weights couldn't be worked out. The criteria are filled in; type their weights.",
    shape: () =>
        "Its formulas group the tasks in a way a rule can't. The criteria come from its headings; type their weights.",
};

function describeTyped({ notes, check }) {
    const weights = notes.hasWeights
        ? "Its grades are typed, not calculated, so the weights come from its headings."
        : "Its grades are typed, not calculated, so type the weights.";
    if (!check || !notes.hasWeights) return [weights];
    return [
        weights,
        `It gives the grade in your file for ${check.same} of ${check.of} ${check.of === 1 ? "student" : "students"}.`,
    ];
}

// The sentences on top of the editor, one paragraph each. isSure: nothing in
// them needs a look before saving.
function describe(fileName, choice, finalGrade) {
    const { notes, problem, check } = choice;
    const first = problem
        ? [PROBLEMS[problem.kind](problem)]
        : notes.isTyped
          ? describeTyped(choice)
          : describeCheck(choice);
    const lines = [[`Made from ${fileName}.`, ...first].join(" ")];
    if (notes.isLowestDropped) {
        lines.push("Your file leaves out the lowest score. CompUGrade counts every score.");
    }
    if (notes.bonus.length && check && check.same < check.of) {
        lines.push(
            `Your file adds a bonus (${formatList(notes.bonus)}). A rule can't hold one, so it was left out.`,
        );
    }
    if (finalGrade === "other") {
        lines.push(
            "Your file's final grade isn't the average of its terms. CompUGrade averages them.",
        );
    }
    const isSure =
        Boolean(check) &&
        check.same === check.of &&
        notes.hasWeights &&
        !notes.isUnclear &&
        !notes.bonus.length &&
        lines.length === 1;
    return { lines, isSure };
}

// choice: one of readRules' choices, with a tree. The result goes through the
// browser's history, so it is plain data:
//   tree, settings  what the editor starts from
//   lines, isSure   the note on top
//   shortened       the ids of criteria whose names were cut
//   notInFile       the settings the file says nothing about
export function startFromFile({ fileName, choice, finalGrade }) {
    return {
        tree: choice.tree,
        settings: choice.settings,
        ...describe(fileName, choice, finalGrade),
        shortened: choice.notes.shortened,
        notInFile: choice.notes.notInFile,
    };
}
