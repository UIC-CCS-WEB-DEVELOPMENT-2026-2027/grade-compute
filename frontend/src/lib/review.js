// The grade review (F27, T-JM-122): why a released grade differs from the
// student's own scores, and which tasks to check. It is about one term's grade,
// or without a termKey the final grade. The method is in spec/grading-rules.md
// §4. Pure functions over an enrolment as the API returns it.
import {
    calculateComparedFinalGrade,
    calculateComparedTermGrade,
    calculateOfficialFinalGrade,
    calculateOfficialGrade,
    toTaskList,
    updateTermTasks,
} from "./grades.js";
import { taskLabel } from "./history.js";
import { toNumber } from "./number.js";
import { getRuleLeaves } from "./rules.js";
import { countedOwnScore } from "./scores.js";
import { getClassTermKeys } from "./terms.js";

// From the grade with the student's own scores to the official one. Each part
// of the difference is the change from the step before.
const STEPS = [
    { preferOwn: true, ownScores: true, customTasks: true },
    { preferOwn: false, ownScores: true, customTasks: true },
    { preferOwn: false, ownScores: false, customTasks: true },
    { preferOwn: false, ownScores: false, customTasks: false },
];

// To the two decimals grades show, so the numbers on screen add up too.
function toShown(value) {
    return Number(value.toFixed(2));
}

function reviewedTerms(enrolment, termKey) {
    return termKey ? [termKey] : getClassTermKeys(enrolment?.class?.gradingPeriods);
}

// Whether the student entered a score that counts under the subject's rule, on
// one of the professor's tasks or their own.
export function hasOwnScores(enrolment, termKey) {
    return reviewedTerms(enrolment, termKey).some((key) =>
        getRuleLeaves(enrolment?.rule).some((criterion) =>
            toTaskList(enrolment.grades?.[key]?.[criterion.id]).some(
                (task) => countedOwnScore(task) !== null,
            ),
        ),
    );
}

// { own, differences, missing, ownTasks, official }: the grade with the
// student's own scores, the three parts that lead from it to the official one
// (own + the parts = official), and the official one. Null without an official
// grade, or without a score of the student's own to compare it with.
export function getGradeGap(enrolment, termKey) {
    if (!hasOwnScores(enrolment, termKey)) return null;
    const grades = STEPS.map((counts) =>
        termKey
            ? calculateComparedTermGrade(enrolment, termKey, enrolment?.rule, counts)
            : calculateComparedFinalGrade(enrolment, enrolment?.rule, counts),
    );
    if (grades.includes(null)) return null;
    const [own, afterOfficial, afterMissing, official] = grades.map(toShown);
    return {
        own,
        differences: toShown(afterOfficial - own),
        missing: toShown(afterMissing - afterOfficial),
        ownTasks: toShown(official - afterMissing),
        official,
    };
}

// The professor's tasks the student scored whose official score is "missing"
// or "different": [{ taskId, termKey, title, kind, ownScore, officialScore,
// maxScore, effect }]. effect: how far that official grade would move with
// the student's own score as the official one. The largest move comes first,
// whichever way it goes, and between equals a missing score.
export function getReviewItems(enrolment, termKey) {
    const { rule } = enrolment;
    const officialOf = (record) =>
        termKey
            ? calculateOfficialGrade(record, termKey, rule)
            : calculateOfficialFinalGrade(record, rule);
    const official = officialOf(enrolment);
    if (official === null) return [];

    const items = reviewedTerms(enrolment, termKey).flatMap((key) =>
        getRuleLeaves(rule).flatMap((criterion) =>
            toTaskList(enrolment.grades?.[key]?.[criterion.id]).flatMap((task, index) => {
                const ownScore = countedOwnScore(task);
                const officialScore = toNumber(task.officialScore);
                if (task.isCustomTask || ownScore === null || ownScore === officialScore) return [];

                const corrected = updateTermTasks(enrolment, key, criterion.id, (tasks) =>
                    tasks.map((item) =>
                        item === task ? { ...item, officialScore: ownScore } : item,
                    ),
                );
                return {
                    taskId: task.id,
                    termKey: key,
                    title: taskLabel(task, criterion.name, index),
                    kind: officialScore === null ? "missing" : "different",
                    ownScore,
                    officialScore,
                    maxScore: toNumber(task.maxScore),
                    effect: toShown(officialOf(corrected) - official),
                };
            }),
        ),
    );
    return items.sort(
        (a, b) =>
            Math.abs(b.effect) - Math.abs(a.effect) ||
            Number(b.kind === "missing") - Number(a.kind === "missing"),
    );
}
