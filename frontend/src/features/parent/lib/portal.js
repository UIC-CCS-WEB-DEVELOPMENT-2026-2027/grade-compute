// The parent portal's view of a linked student's official subjects
// (spec/roles/parent.md §3, §4, T-JM-77). Pure functions over what
// GET /api/parent/students/{id}/enrolments returns: every grade comes from
// official scores only, with lib/grades.js and the rule's settings.
import { calculateOfficialFinalGrade, calculateOfficialGrade, toTaskList } from "@/lib/grades";
import { getGradeStage, getTermStages } from "@/lib/gradeStatus";
import { getRuleLeaves } from "@/lib/rules";
import { getGradeStatus, getRuleSettings } from "@/lib/ruleSettings";
import { getClassTerms, toTermKey } from "@/lib/terms";
import {
    SEMESTER_KEYS,
    formatAcademicYear,
    getSemesterName,
    toSemesterId,
} from "@/services/semesters";

// How long a score is new, and how many a card lists (T-JM-194).
const NEW_SCORE_DAYS = 14;
const NEW_SCORE_COUNT = 5;

// The API refuses a deactivated student's subjects (403, T-JM-161).
export function isGradesHidden(error) {
    return error?.response?.status === 403;
}

// What the overall official grade is called: it is final only once the professor
// has released every term (T-JM-194, T-JM-210).
function getGradeLabel(stage) {
    return stage === "entering" ? "Grade so far" : "Final grade";
}

// One row per official subject: { id, code, name, professor, professorEmail,
// professorVerified, section, finalGrade, status: { key, label }, stage, gradeLabel }, stage being
// whether the final grade is under review or final (getGradeStage).
export function getOfficialSubjects(enrolments) {
    return (enrolments ?? []).map((enrolment) => {
        const finalGrade = calculateOfficialFinalGrade(enrolment, enrolment.rule);
        const stage = getGradeStage(enrolment);
        return {
            id: enrolment.id,
            code: enrolment.class.subjectCode,
            name: enrolment.class.subjectName,
            professor: enrolment.class.professorName,
            professorEmail: enrolment.class.professorEmail,
            professorVerified: enrolment.class.professorVerified,
            section: enrolment.class.programSection,
            finalGrade,
            status: getGradeStatus(getRuleSettings(enrolment.rule), finalGrade),
            stage,
            gradeLabel: getGradeLabel(stage),
            // Its rule can't be read, so there is no grade to work out.
            ruleProblem: Boolean(enrolment.ruleProblem),
        };
    });
}

// One subject in one term: the class's terms, the term shown (an unknown one
// falls back to the first), its official term grade and the final grade, each
// with its status, whether a task with no score counts as zero, and each
// criterion of the rule with its share and its tasks in the term ({ id, title,
// score, maxScore }, score null when there is no official score yet).
// finalStage is the course's stage and termStage the term's, which stays
// "entering" with one period.
export function getSubjectTerm(enrolment, term) {
    const terms = getClassTerms(enrolment.class.gradingPeriods);
    const termKey = toTermKey(term, terms);
    const settings = getRuleSettings(enrolment.rule);
    const termGrade = calculateOfficialGrade(enrolment, termKey, enrolment.rule);
    const finalGrade = calculateOfficialFinalGrade(enrolment, enrolment.rule);
    const finalStage = getGradeStage(enrolment);
    const termTasks = enrolment.grades?.[termKey] ?? {};
    return {
        terms,
        termKey,
        termGrade,
        termStatus: getGradeStatus(settings, termGrade),
        termStage: getTermStages(enrolment, terms)?.[termKey] ?? "entering",
        finalGrade,
        finalStatus: getGradeStatus(settings, finalGrade),
        finalStage,
        finalLabel: getGradeLabel(finalStage),
        emptyCountsAsZero: settings.emptyTasks === "zero",
        criteria: getRuleLeaves(enrolment.rule).map((leaf) => ({
            id: leaf.id,
            name: leaf.path.join(" · "),
            share: leaf.effectiveShare,
            tasks: toTaskList(termTasks[leaf.id]).map((task) => ({
                id: task.id,
                title: task.title,
                score: task.officialScore ?? null,
                maxScore: task.maxScore,
            })),
        })),
    };
}

// The official scores first entered in the last 14 days, the newest first, at
// most five: { taskId, enrolmentId, code, title, score, maxScore, scoredAt,
// term }. Only what a subject's page shows: the terms of its class and the
// criteria of its rule. A corrected score keeps its first date, so it isn't new.
export function getNewScores(enrolments, now = new Date()) {
    const since = now.getTime() - NEW_SCORE_DAYS * 24 * 60 * 60 * 1000;
    return (enrolments ?? [])
        .filter((enrolment) => !enrolment.ruleProblem)
        .flatMap((enrolment) =>
            getClassTerms(enrolment.class.gradingPeriods).flatMap(({ key: term }) =>
                getRuleLeaves(enrolment.rule)
                    .flatMap((leaf) => toTaskList(enrolment.grades?.[term]?.[leaf.id]))
                    .map((task) => ({
                        taskId: task.id,
                        enrolmentId: enrolment.id,
                        code: enrolment.class.subjectCode,
                        title: task.title,
                        score: task.officialScore ?? null,
                        maxScore: task.maxScore,
                        scoredAt: task.officialScoredAt ?? null,
                        term,
                    })),
            ),
        )
        .filter(
            ({ score, scoredAt }) =>
                score !== null && scoredAt !== null && Date.parse(scoredAt) >= since,
        )
        .sort((a, b) => Date.parse(b.scoredAt) - Date.parse(a.scoredAt) || b.taskId - a.taskId)
        .slice(0, NEW_SCORE_COUNT);
}

function previousYear(academicYear) {
    const first = Number(academicYear.slice(0, 4)) - 1;
    return `${first}-${first + 1}`;
}

// The semesters a parent can pick: last academic year's and this one's, in
// order. Each { id, semester, academicYear, label }.
export function getPortalSemesters(current) {
    return [previousYear(current.academicYear), current.academicYear].flatMap((academicYear) =>
        SEMESTER_KEYS.map((semester) => ({
            id: toSemesterId({ semester, academicYear }),
            semester,
            academicYear,
            label: `${getSemesterName(semester)} ${formatAcademicYear(academicYear)}`,
        })),
    );
}
