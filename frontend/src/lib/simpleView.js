// What Simple view shows of a subject (spec/features.md F29): one grade, its
// status, and the one next step on Home. Pure functions over enrolments as the
// API returns them. The grades are Standard's own (grades.js); only which one
// shows is decided here.
import {
    calculateOfficialFinalGrade,
    calculateOfficialGrade,
    calculateUnofficialFinalGrade,
    calculateUnofficialGrade,
    getOfficialAssessments,
    toTaskList,
} from "./grades.js";
import { formatGrade } from "./format.js";
import { getClosedMessage, getGradeStage, showsExpected } from "./gradeStatus.js";
import { getGradeStatus, getRuleSettings } from "./ruleSettings.js";
import { toNumber } from "./number.js";
import { TERM_KEYS } from "./terms.js";

// A grade as Simple view writes it: "72.4%".
export function showGrade(grade) {
    return formatGrade(grade, { decimals: 1 });
}

// Whether the teacher has entered a score, in one term or in any. A rule that
// counts empty tasks as zero gives an official grade before that, which would
// tell a student they need help before anything was marked.
function hasTeachersScore(enrolment, termKey) {
    const terms = termKey ? [termKey] : TERM_KEYS;
    return terms.some((term) => getOfficialAssessments(enrolment.grades?.[term]).length > 0);
}

// The grade to show, for a term or (without termKey) the final grade so far:
// the teacher's, or with none the one with the student's own scores, but never
// that once the final grades are released.
// Returns { grade, source: "teacher" | "mine" | null }.
export function getShownGrade(enrolment, termKey = null) {
    const { rule } = enrolment;
    const isEntering = showsExpected(enrolment);
    if (!isEntering || hasTeachersScore(enrolment, termKey)) {
        const official = termKey
            ? calculateOfficialGrade(enrolment, termKey, rule)
            : calculateOfficialFinalGrade(enrolment, rule);
        if (official !== null) return { grade: official, source: "teacher" };
    }
    if (isEntering) {
        const mine = termKey
            ? calculateUnofficialGrade(enrolment, termKey, rule)
            : calculateUnofficialFinalGrade(enrolment, rule);
        if (mine !== null) return { grade: mine, source: "mine" };
    }
    return { grade: null, source: null };
}

// A term's grade with the student's own scores, for the small line beside the
// teacher's grade: null when it reads the same, when it is the grade shown
// already, or once the final grades are released.
export function getMyOtherGrade(enrolment, termKey) {
    const { grade, source } = getShownGrade(enrolment, termKey);
    if (source !== "teacher" || !showsExpected(enrolment)) return null;
    const mine = calculateUnofficialGrade(enrolment, termKey, enrolment.rule);
    return mine === null || showGrade(mine) === showGrade(grade) ? null : mine;
}

// The term a subject opens on: the last one with a score of either kind, or
// the first. terms: the class's (getClassTerms).
export function getLatestTermKey(enrolment, terms) {
    const hasScore = ({ key }) =>
        Object.values(enrolment.grades?.[key] ?? {})
            .flatMap(toTaskList)
            .some(
                (task) =>
                    toNumber(task.officialScore) !== null ||
                    toNumber(task.studentReportedScore) !== null,
            );
    return (terms.findLast(hasScore) ?? terms[0]).key;
}

// The status of the grade shown: key "passing", "below" or "none", and the
// school's own word for it when the rule has descriptors.
export function getShownStatus(enrolment, termKey = null) {
    const settings = getRuleSettings(enrolment.rule);
    const { key, label } = getGradeStatus(settings, getShownGrade(enrolment, termKey).grade);
    return { key, schoolLabel: key !== "none" && settings.descriptors.length ? label : null };
}

function toStep(kind, enrolment = null) {
    return {
        kind,
        enrolmentId: enrolment?.id ?? null,
        subjectName: enrolment?.class.subjectName ?? null,
    };
}

// The one thing to do next on Home, the first that applies (F29). enrolments:
// the current semester's.
export function getNextStep(enrolments) {
    if (enrolments.length === 0) return toStep("addSubject");

    const review = enrolments.find((item) => getGradeStage(item) === "review");
    if (review) return toStep("checkGrade", review);

    const open = enrolments.filter((item) => getClosedMessage(item) === null);
    const [lowest] = open
        .filter((item) => getShownStatus(item).key === "below")
        .sort((a, b) => getShownGrade(a).grade - getShownGrade(b).grade);
    if (lowest) return toStep("needsHelp", lowest);

    // Nothing can be typed in a closed subject, so only an open one asks.
    if (open.length > 0 && enrolments.every((item) => getShownGrade(item).grade === null)) {
        return toStep("addScore", open[0]);
    }
    return toStep(open.length === 0 ? "done" : "planGoal");
}
