// The seed data (src/test/seedDb.json) in the shapes the API returns, so
// tests that move to the API keep the seed's grades. Seed ids become numbers
// the way the API's are: class C101 is enrolment 101, rule CR-1 is rule 1.
import { getClassTermKeys } from "@/lib/terms.js";
import { makeSeedDb, makeTask } from "./fixtures.js";

export function toApiId(id) {
    return Number(String(id).replace(/\D/g, ""));
}

// A rule as GET /api/rules returns it (RuleResource).
export function toApiRule(rule, extra = {}) {
    return {
        id: toApiId(rule.id),
        ruleName: rule.ruleName,
        tags: rule.tags ?? [],
        schools: rule.schools ?? [],
        criteria: rule.criteria,
        effectiveMultipliers: rule.effectiveMultipliers,
        isTemplate: false,
        updatedAt: "2026-11-11T00:00:00.000000Z",
        copiedFromRuleId: null,
        canEdit: true,
        usage: [],
        ...extra,
    };
}

// One student's enrolments as GET /api/enrolments returns them
// (EnrolmentResource), all in the first semester of 2026-2027.
export function toApiEnrolments(db = makeSeedDb(), studentId = "U1") {
    return db.classes.flatMap((classItem) => {
        const record = classItem.studentRecords?.find((item) => item.studentId === studentId);
        if (!record) return [];
        const subject = db.subjects.find((item) => item.id === classItem.subjectId);
        const rule = db.computationRules.find((item) => item.id === classItem.computationRuleId);
        const professor = db.users.find((user) => user.id === classItem.professorId);
        return [
            {
                id: toApiId(classItem.id),
                class: {
                    id: toApiId(classItem.id),
                    subjectCode: subject.subjectCode,
                    subjectName: subject.subjectName,
                    professorName: classItem.professorName ?? professor?.name ?? null,
                    isProfessorsClass: Boolean(classItem.professorId),
                    programSection: classItem.programSection,
                    semester: "first",
                    academicYear: "2026-2027",
                    units: 3,
                    status: classItem.status,
                    gradeStatus: "entering",
                    releasedAt: null,
                    reviewUntil: null,
                    finalizedAt: null,
                    reopened: null,
                },
                canEdit: true,
                rule: rule ? toApiRule(rule) : null,
                targetGradeSandbox: record.targetGradeSandbox,
                grades: record.grades,
            },
        ];
    });
}

// The seed student's enrolments: IT101 (enrolment 101) with rule 1.
export function makeApiEnrolments() {
    return toApiEnrolments(makeSeedDb());
}

// An enrolment whose professor has moved its grades to "under_review" or
// "finalized" (F27). canEdit and the class's dates can be given.
export function withGradeStatus(enrolment, gradeStatus, extra = {}) {
    const { canEdit = gradeStatus !== "finalized", ...dates } = extra;
    return { ...enrolment, canEdit, class: { ...enrolment.class, gradeStatus, ...dates } };
}

// An enrolment whose class moves each term on its own: {prelim: "finalized"}.
// A shown term that isn't named is still entering scores. The class's status
// sums them up as the API's does; canEdit and the class's dates can be given.
export function withTermGrades(enrolment, statuses, extra = {}) {
    const termGrades = Object.fromEntries(
        getClassTermKeys(enrolment.class.gradingPeriods).map((key) => [
            key,
            {
                gradeStatus: statuses[key] ?? "entering",
                releasedAt: null,
                reviewUntil: null,
                finalizedAt: null,
                reopened: null,
            },
        ]),
    );
    const all = Object.values(termGrades).map((term) => term.gradeStatus);
    let gradeStatus = all.includes("entering") ? "entering" : "under_review";
    if (all.every((status) => status === "finalized")) gradeStatus = "finalized";
    const subject = { ...enrolment, class: { ...enrolment.class, termGrades } };
    return withGradeStatus(subject, gradeStatus, extra);
}

// An enrolment whose class has one grading period (the whole course).
export function inOnePeriod(enrolment) {
    return { ...enrolment, class: { ...enrolment.class, gradingPeriods: "whole-course" } };
}

// A subject under Labs 60%, Exam 40%, with a different state in each term:
//           official   with the student's own scores
//   Prelim    86.4       88     (their own task)
//   Midterm   91.6       91.6
//   Finals    81.6       85.2   (their own score on Lab 4)
export function makeTermsEnrolment(
    statuses = { prelim: "finalized", midterm: "under_review" },
    grades = {},
) {
    const criterion = (id, weight) => ({ id, name: id, weight, children: [] });
    const [enrolment] = makeApiEnrolments();
    return withTermGrades(
        {
            ...enrolment,
            rule: {
                ...enrolment.rule,
                criteria: [criterion("Labs", 0.6), criterion("Exam", 0.4)],
                effectiveMultipliers: { Labs: 0.6, Exam: 0.4 },
            },
            targetGradeSandbox: {},
            grades: {
                prelim: {
                    Labs: [
                        makeTask("p1", 100, 84, null, { title: "Lab 1" }),
                        makeTask("p2", 75, null, 67, { title: "Practice", isCustomTask: true }),
                    ],
                    Exam: [makeTask("p3", 100, 90, null, { title: "Prelim Exam" })],
                },
                midterm: {
                    Labs: [makeTask("m1", 100, 90, null, { title: "Lab 2" })],
                    Exam: [makeTask("m2", 100, 94, null, { title: "Midterm Exam" })],
                },
                finals: {
                    Labs: [
                        makeTask("f1", 50, 40, null, { title: "Lab 3" }),
                        makeTask("f2", 50, null, 46, { title: "Lab 4" }),
                    ],
                    Exam: [makeTask("f3", 100, 84, null, { title: "Final Exam" })],
                },
                ...grades,
            },
        },
        statuses,
    );
}

// The same subject in a class with one grading period, in this status: as the
// API answers, with termGrades, and as a kept answer without them.
export function makeOnePeriodEnrolments(status) {
    const enrolment = makeTermsEnrolment({});
    const onePeriod = inOnePeriod({
        ...enrolment,
        class: { ...enrolment.class, termGrades: undefined },
    });
    return [withTermGrades(onePeriod, { prelim: status }), withGradeStatus(onePeriod, status)];
}

// The seed rules as GET /api/rules returns them.
export function makeApiRules() {
    return makeSeedDb().computationRules.map((rule) => toApiRule(rule));
}

export const CURRENT_SEMESTER = { semester: "first", academicYear: "2026-2027" };

// The reads every student page makes: the current semester, the enrolments
// and the rules. Pass to fakeApi, with any routes a test adds.
export function studentRoutes({ enrolments = makeApiEnrolments(), rules = makeApiRules() } = {}) {
    return {
        "GET /semesters/current": () => ({ data: CURRENT_SEMESTER }),
        "GET /enrolments": () => ({ data: enrolments }),
        "GET /enrolments/semesters": () => ({ data: [{ ...CURRENT_SEMESTER, isCurrent: true }] }),
        "GET /rules": () => ({ data: rules }),
    };
}

// One of GET /api/updates' updates (F2a), in the seed student's IT101: a first
// score in Midterm's Quiz 1, or a move of Midterm's grades, which has no task.
export function makeUpdate({ kind = "new_scores", ...values } = {}) {
    const isMove = ["released", "finalized", "reopened"].includes(kind);
    return {
        kind,
        at: "2026-11-10T02:00:00.000000Z",
        enrolmentId: 101,
        subjectCode: "IT101",
        gradingPeriods: "prelim-midterm-finals",
        term: "midterm",
        tasks: isMove ? [] : [{ id: 7, title: "Quiz 1", score: 18, maxScore: 20 }],
        from: null,
        to: null,
        ...values,
    };
}

// IT101 with Prelim (86.4) and Midterm (91.6) final and nothing in Finals yet:
// 88% for the course needs 86 there. plan: what is saved for Finals.
export function makeGoalEnrolment(plan = {}, { courseGoal = 88, statuses, grades } = {}) {
    const nothing = { Labs: [], Exam: [] };
    return {
        ...makeTermsEnrolment(statuses ?? { prelim: "finalized", midterm: "finalized" }, {
            finals: nothing,
            ...grades,
        }),
        targetGradeSandbox: { courseGoal, terms: { finals: plan } },
    };
}

// That subject behind a fake API that keeps its plans as PATCH changes them,
// with Midterm's final grade (change 12) as its newest update.
export function goalRoutes(enrolment, routes = {}) {
    let stored = enrolment;
    const update = makeUpdate({ kind: "finalized", changeId: 12, courseFinal: false });
    return {
        ...studentRoutes(),
        "GET /updates": () => ({ data: { updates: [update], unseen: 0 } }),
        "GET /enrolments": () => ({ data: [stored] }),
        "GET /enrolments/:id": () => ({ data: stored }),
        "PATCH /enrolments/:id/terms/:term": ({ params, body }) => {
            const { terms, ...targets } = stored.targetGradeSandbox;
            stored = {
                ...stored,
                targetGradeSandbox: {
                    ...targets,
                    terms: { ...terms, [params.term]: { ...terms[params.term], ...body } },
                },
            };
            return { data: body };
        },
        ...routes,
    };
}

// The ways a rule saved before the API checked it can't be read (T-JM-162).
export const UNREADABLE_CRITERIA = {
    "named criteria": { a: { id: "AT", name: "AT", weight: 1, children: [] } },
    "named sub-criteria": [
        { id: "A", name: "A", weight: 1, children: { a: { id: "AT", name: "AT", weight: 1 } } },
    ],
    "an object's own name as an id": [
        { id: "constructor", name: "Quizzes", weight: 1, children: [] },
    ],
};

// An enrolment (or a class) whose rule has these criteria.
export function withCriteria(record, criteria, effectiveMultipliers = { AT: 1, constructor: 1 }) {
    return { ...record, rule: { ...record.rule, criteria, effectiveMultipliers } };
}
