// The grade, status and next step Simple view shows (F29).
import { describe, expect, it } from "vitest";
import { makeApiEnrolments, makeTermsEnrolment, withGradeStatus } from "@/test/apiFixtures.js";
import { makeTask } from "@/test/fixtures.js";
import { calculateUnofficialGrade } from "./grades.js";
import {
    getGoalAnswer,
    getGoalChoices,
    getLatestTermKey,
    getMyOtherGrade,
    getNextStep,
    getShownGrade,
    getShownStatus,
    readTableRows,
    getPlanTermKey,
} from "./simpleView.js";
import { getEnrolledSubjects } from "./subjects.js";
import { getClassTerms } from "./terms.js";

const DESCRIPTORS = [
    { min: 0, label: "Emerging" },
    { min: 65, label: "Developing" },
    { min: 75, label: "Connecting" },
    { min: 80, label: "Benchmarking" },
];

const official = (score) => ({ id: 1, title: "Quiz 1", maxScore: 100, officialScore: score });
const mine = (score) => ({ id: 2, title: "Quiz 2", maxScore: 100, studentReportedScore: score });

let nextId = 1;

// One criterion worth everything, so a term's grade is its tasks' average.
function subject({ name = "Ethics", prelim = [], midterm = [], status, canEdit, settings } = {}) {
    return {
        id: nextId++,
        ...(canEdit === undefined ? {} : { canEdit }),
        class: { subjectName: name, gradeStatus: status ?? "entering", gradingPeriods: null },
        rule: {
            id: 1,
            criteria: [{ id: "all", name: "Tasks", weight: 1, children: [] }],
            effectiveMultipliers: { all: 1 },
            settings: settings ?? null,
        },
        grades: { prelim: { all: prelim }, midterm: { all: midterm }, finals: {} },
    };
}

describe("getShownGrade and getShownStatus", () => {
    it("shows the student's own scores for a subject with no teacher's grade", () => {
        const own = subject({ prelim: [mine(80)] });
        expect(getShownGrade(own)).toEqual({ grade: 80, source: "mine" });
        expect(getShownStatus(own)).toEqual({ key: "passing", schoolLabel: null });
    });

    it("shows the teacher's grade and its status, whatever the expected one is", () => {
        const both = subject({ prelim: [official(72.4), mine(87.6)] });
        expect(getShownGrade(both)).toEqual({ grade: 72.4, source: "teacher" });
        expect(getShownStatus(both).key).toBe("below");
        expect(getShownGrade(both, "prelim")).toEqual({ grade: 72.4, source: "teacher" });
    });

    it("reads one term at a time", () => {
        const terms = subject({ prelim: [official(90)], midterm: [mine(70)] });
        expect(getShownGrade(terms, "midterm")).toEqual({ grade: 70, source: "mine" });
        expect(getShownStatus(terms, "midterm").key).toBe("below");
        expect(getShownGrade(terms, "finals")).toEqual({ grade: null, source: null });
    });

    it("never shows the student's own once the grades are released", () => {
        for (const status of ["under_review", "finalized"]) {
            const released = subject({ prelim: [mine(80)], status });
            expect(getShownGrade(released)).toEqual({ grade: null, source: null });
            expect(getShownStatus(released).key).toBe("none");
        }
    });

    it("has no grade to show without a score", () => {
        expect(getShownGrade(subject({ prelim: [official(null)] }))).toEqual({
            grade: null,
            source: null,
        });
        expect(getShownStatus(subject()).key).toBe("none");
    });

    // Such a rule's official grade is a number before the teacher enters anything.
    it("has no teacher's grade before the teacher's first score, with empty tasks as zero", () => {
        const settings = { emptyTasks: "zero", conversion: "linear", conversionBase: 40 };
        const waiting = subject({ prelim: [official(null)], settings });
        expect(getShownGrade(waiting)).toEqual({ grade: null, source: null });
        expect(getShownGrade(waiting, "prelim")).toEqual({ grade: null, source: null });

        const started = subject({ prelim: [official(null), official(100)], settings });
        expect(getShownGrade(started)).toEqual({ grade: 70, source: "teacher" });

        // Released, the final grade is what the rule says.
        const released = subject({ prelim: [official(null)], settings, status: "finalized" });
        expect(getShownGrade(released)).toEqual({ grade: 40, source: "teacher" });
    });

    it("adds the school's own word when the rule has descriptors", () => {
        const deped = subject({ prelim: [official(78)], settings: { descriptors: DESCRIPTORS } });
        expect(getShownStatus(deped)).toEqual({ key: "passing", schoolLabel: "Connecting" });
        const empty = subject({ settings: { descriptors: DESCRIPTORS } });
        expect(getShownStatus(empty)).toEqual({ key: "none", schoolLabel: null });
    });
});

describe("getNextStep", () => {
    const passing = () => subject({ name: "Math", prelim: [official(90)] });
    const below = (name = "Ethics", score = 70) => subject({ name, prelim: [official(score)] });
    const empty = () => subject({ name: "Science" });
    const review = () =>
        subject({ name: "Filipino", prelim: [official(60)], status: "under_review" });
    const closed = (score = 60) =>
        subject({
            name: "Art",
            prelim: [official(score)],
            status: "finalized",
            canEdit: false,
        });
    const step = (kind, enrolment = null) => ({
        kind,
        enrolmentId: enrolment?.id ?? null,
        subjectName: enrolment?.class.subjectName ?? null,
    });

    it("asks for a first subject", () => {
        expect(getNextStep([])).toEqual(step("addSubject"));
    });

    it("sends the student to check a grade under review, before one that needs help", () => {
        const waiting = review();
        expect(getNextStep([below(), waiting])).toEqual({
            ...step("checkGrade", waiting),
            termKey: "finals",
            termLabel: "Finals",
        });
    });

    it("picks the lowest grade below passing", () => {
        const lowest = below("AP", 60);
        expect(getNextStep([below(), lowest, passing()])).toEqual(step("needsHelp", lowest));
    });

    it("never asks for help with a closed subject", () => {
        expect(getNextStep([closed(), passing()])).toEqual(step("planGoal"));
    });

    it("asks for a first score when no subject has one", () => {
        const first = empty();
        expect(getNextStep([first, empty()])).toEqual(step("addScore", first));
    });

    it("needs help before a first score elsewhere", () => {
        const low = below();
        expect(getNextStep([empty(), low])).toEqual(step("needsHelp", low));
    });

    it("says all done when every subject is closed, with or without scores", () => {
        expect(getNextStep([closed(90), closed()])).toEqual(step("done"));
        const unscored = subject({ canEdit: false });
        expect(getNextStep([unscored])).toEqual(step("done"));
    });

    it("plans a goal otherwise", () => {
        expect(getNextStep([passing(), empty()])).toEqual(step("planGoal"));
        expect(getNextStep([closed(90), passing()])).toEqual(step("planGoal"));
    });
});

describe("getMyOtherGrade", () => {
    it("is the grade with the student's own scores, when it differs from the teacher's", () => {
        const both = subject({ prelim: [official(80), mine(90)] });
        expect(getMyOtherGrade(both, "prelim")).toBe(85);
        expect(getMyOtherGrade(subject({ prelim: [official(80)] }), "prelim")).toBeNull();
        expect(getMyOtherGrade(subject({ prelim: [official(80), mine(80)] }), "prelim")).toBeNull();
    });

    it("is nothing when it is already the grade shown, or the grades are released", () => {
        expect(getMyOtherGrade(subject({ prelim: [mine(90)] }), "prelim")).toBeNull();
        const released = subject({ prelim: [official(80), mine(90)], status: "under_review" });
        expect(getMyOtherGrade(released, "prelim")).toBeNull();
    });
});

describe("getLatestTermKey", () => {
    const latest = (enrolment, periods) => getLatestTermKey(enrolment, getClassTerms(periods));

    it("is the last term with a score of either kind", () => {
        const full = subject({ prelim: [official(90), official(80)], midterm: [mine(70)] });
        expect(latest(full)).toBe("midterm");
        expect(latest(subject({ prelim: [mine(0)] }))).toBe("prelim");
        expect(latest(full, "three-terms")).toBe("midterm");
    });

    it("is the first term without any score, and a one-period class's only term", () => {
        expect(latest(subject())).toBe("prelim");
        expect(latest(subject({ midterm: [{ id: 3, maxScore: 10 }] }))).toBe("prelim");
        expect(latest(subject({ midterm: [official(80)] }), "whole-course")).toBe("prelim");
    });
});

describe("getGoalChoices", () => {
    it("offers the passing grade, 80, 85 and 90, and nothing below passing", () => {
        expect(getGoalChoices(75)).toEqual([75, 80, 85, 90]);
        expect(getGoalChoices(80)).toEqual([80, 85, 90]);
        expect(getGoalChoices(60)).toEqual([60, 80, 85, 90]);
        expect(getGoalChoices(95)).toEqual([95]);
    });
});

describe("getGoalAnswer", () => {
    const open = (id, title, maxScore = 100) => ({ id, title, maxScore, officialScore: null });
    // Two criteria, 60% and 40%.
    const split = ({ quizzes = [], exam = [], settings } = {}) => {
        const enrolment = subject({ settings });
        enrolment.rule.criteria = [
            { id: "Q", name: "Quiz", weight: 0.6, children: [] },
            { id: "E", name: "Exam", weight: 0.4, children: [] },
        ];
        enrolment.rule.effectiveMultipliers = { Q: 0.6, E: 0.4 };
        enrolment.grades.prelim = { Q: quizzes, E: exam };
        return enrolment;
    };

    it("says what is needed on each task, rounded up", () => {
        const enrolment = subject({
            prelim: [official(80), open(3, "Quiz 3", 20), open(4, null, 50)],
        });
        // (80 + 2R) / 3 = 85 needs 87.5.
        expect(getGoalAnswer(enrolment, "prelim", 85)).toMatchObject({
            kind: "needed",
            needed: 88,
            taskCount: 2,
            guessed: [],
            tasks: [
                { taskId: 3, title: "Quiz 3", needed: 18, maxScore: 20 },
                { taskId: 4, title: "Tasks 3", needed: 44, maxScore: 50 },
            ],
        });
    });

    it("never asks for more than a task's highest score", () => {
        const enrolment = subject({ prelim: [open(3, "Quiz 3", 7.5)] });
        expect(getGoalAnswer(enrolment, "prelim", 99).tasks[0].needed).toBe(7.5);
        expect(getGoalAnswer(enrolment, "prelim", 100).needed).toBe(100);
    });

    it("calls more than 90 a big goal", () => {
        const enrolment = subject({ prelim: [open(3, "Quiz 3")] });
        expect(getGoalAnswer(enrolment, "prelim", 90)).toMatchObject({
            kind: "needed",
            needed: 90,
        });
        expect(getGoalAnswer(enrolment, "prelim", 90.01)).toMatchObject({
            kind: "big",
            needed: 91,
        });
    });

    it("knows a goal that is reached, too far, or has no tasks left", () => {
        const half = subject({ prelim: [official(65.5), open(3, "Quiz 3")] });
        expect(getGoalAnswer(half, "prelim", 30).kind).toBe("reached");
        // The most is (65.5 + 100) / 2 = 82.75.
        expect(getGoalAnswer(half, "prelim", 90)).toMatchObject({ kind: "tooFar", best: 82 });
        const all = subject({ prelim: [official(84)] });
        expect(getGoalAnswer(all, "prelim", 90)).toMatchObject({
            kind: "complete",
            grade: 84,
            tasks: [],
        });
    });

    it("has no plan for a rule without criteria", () => {
        const enrolment = subject();
        enrolment.rule.criteria = [];
        enrolment.rule.effectiveMultipliers = {};
        expect(getGoalAnswer(enrolment, "prelim", 90).kind).toBe("noPlan");
    });

    it("counts a criterion with no task yet as one, and names it", () => {
        const answer = getGoalAnswer(split({ quizzes: [open(3, "Quiz 1")] }), "prelim", 85);
        expect(answer).toMatchObject({ needed: 85, taskCount: 2, guessed: [{ name: "Exam" }] });
        expect(answer.tasks.map((task) => task.title)).toEqual(["Quiz 1"]);
    });

    it("uses saved scores alone, whatever Standard's plan has, and keeps that plan", () => {
        const plain = split({ quizzes: [mine(80), open(3, "Quiz 3")] });
        const planned = {
            ...plain,
            targetGradeSandbox: {
                terms: {
                    prelim: {
                        desiredFinalGrade: 85,
                        sandboxDesiredFinalGrade: 60,
                        criteria: { Q: { upcoming: 5 }, E: { expected: 20 } },
                        draftScores: { 3: "10" },
                    },
                },
            },
        };
        const before = structuredClone(planned);
        expect(getGoalAnswer(planned, "prelim", 85)).toEqual(getGoalAnswer(plain, "prelim", 85));
        expect(planned).toEqual(before);
    });

    // Rounded numbers must still get the student there, whatever the rule does.
    it.each([
        ["the default rule", {}],
        ["one passing at 60", { passingGrade: 60 }],
        ["one that rounds", { rounding: "whole" }],
        ["one with component totals", { componentTotals: true }],
        ["one with a linear base", { conversion: "linear", conversionBase: 40 }],
        [
            "one with a conversion table",
            {
                conversion: "table",
                conversionTable: [
                    { min: 0, grade: 60 },
                    { min: 60, grade: 75 },
                    { min: 72.5, grade: 83 },
                    { min: 80.7, grade: 88 },
                    { min: 90.2, grade: 95 },
                ],
            },
        ],
    ])("reaches the goal when every task gets its number: %s", (_, settings) => {
        let checked = 0;
        for (const goal of [75, 80, 82.5, 85, 90]) {
            const enrolment = split({
                quizzes: [mine(71), open(3, "Quiz 3", 15), open(4, "Quiz 4", 40)],
                exam: [open(5, "Exam 1", 60)],
                settings,
            });
            const { tasks } = getGoalAnswer(enrolment, "prelim", goal);
            for (const list of Object.values(enrolment.grades.prelim)) {
                for (const item of list) {
                    const plan = tasks.find((task) => task.taskId === item.id);
                    if (plan) item.studentReportedScore = plan.needed;
                }
            }
            if (tasks.length) {
                checked += 1;
                expect(
                    calculateUnofficialGrade(enrolment, "prelim", enrolment.rule),
                ).toBeGreaterThanOrEqual(goal);
            }
        }
        expect(checked).toBeGreaterThan(1);
    });
});

// The Standard Dashboard's card reads the subjects table, so both agree (F2,
// T-JM-190).
describe("getNextStep for the subjects table", () => {
    const nextStep = (enrolments) =>
        getNextStep(enrolments, readTableRows(getEnrolledSubjects(enrolments)));

    it("goes by the expected grade, not the teacher's alone", () => {
        // The teacher's 72 is below passing; with the student's own it is 81.
        const lifted = subject({ prelim: [official(72), mine(90)] });
        expect(getNextStep([lifted]).kind).toBe("needsHelp");
        expect(nextStep([lifted]).kind).toBe("planGoal");

        const lowered = subject({ prelim: [official(80), mine(50)] });
        expect(getNextStep([lowered]).kind).toBe("planGoal");
        expect(nextStep([lowered])).toMatchObject({ kind: "needsHelp", enrolmentId: lowered.id });
    });

    it("picks the lowest expected grade", () => {
        const teachersLowest = subject({ prelim: [official(60), mine(80)] });
        const lowest = subject({ prelim: [official(70), mine(50)] });
        expect(nextStep([teachersLowest, lowest]).enrolmentId).toBe(lowest.id);
    });

    it("keeps Simple view's order for the rest", () => {
        const empty = () => subject();
        const review = subject({ prelim: [official(60)], status: "under_review" });
        const closed = subject({ prelim: [official(60)], status: "finalized", canEdit: false });
        const first = empty();
        expect(nextStep([]).kind).toBe("addSubject");
        expect(nextStep([subject({ prelim: [mine(50)] }), review])).toMatchObject({
            kind: "checkGrade",
            enrolmentId: review.id,
        });
        expect(nextStep([first, empty()])).toMatchObject({
            kind: "addScore",
            enrolmentId: first.id,
        });
        expect(nextStep([closed]).kind).toBe("done");
        // A final grade is a score, so another subject isn't the "first" one.
        expect(nextStep([closed, empty()]).kind).toBe("planGoal");
    });
});

describe("Simple view a term at a time", () => {
    const record = makeTermsEnrolment();
    const terms = getClassTerms();
    const none = { Labs: [], Exam: [] };

    it("shows the teacher's grade of a released term, without the student's own", () => {
        expect(getShownGrade(record, "prelim").source).toBe("teacher");
        expect(getShownGrade(record, "prelim").grade).toBeCloseTo(86.4);
        expect(getMyOtherGrade(record, "prelim")).toBeNull();
        expect(getMyOtherGrade(record, "finals")).toBeCloseTo(85.2);
        const late = makeTermsEnrolment(undefined, {
            prelim: { Labs: [makeTask("p1", 100, null, 90)], Exam: [] },
        });
        expect(getShownGrade(late, "prelim")).toEqual({ grade: null, source: null });
    });

    it("plans the last open term with a score", () => {
        expect(getPlanTermKey(record, terms)).toBe("finals");
        const nothingSince = makeTermsEnrolment(
            { prelim: "finalized" },
            { midterm: none, finals: none },
        );
        expect(getPlanTermKey(nothingSince, terms)).toBe("midterm");
        const midtermScored = makeTermsEnrolment({ prelim: "finalized" }, { finals: none });
        expect(getPlanTermKey(midtermScored, terms)).toBe("midterm");
        expect(getPlanTermKey({ ...record, canEdit: false }, terms)).toBe("finals");
        const closed = makeTermsEnrolment(
            { prelim: "finalized", midterm: "finalized", finals: "finalized" },
            { finals: none },
        );
        expect(getPlanTermKey(closed, terms)).toBe("midterm");
    });

    it("sends the student to the term under review", () => {
        expect(getNextStep([record])).toEqual({
            kind: "checkGrade",
            enrolmentId: record.id,
            subjectName: record.class.subjectName,
            termKey: "midterm",
            termLabel: "Midterm",
        });
    });

    it("names the latest of several, and no term in a one-period class", () => {
        const two = makeTermsEnrolment({ prelim: "under_review", midterm: "under_review" });
        expect(getNextStep([two])).toMatchObject({ termKey: "midterm" });
        const [enrolment] = makeApiEnrolments();
        const whole = withGradeStatus(
            { ...enrolment, class: { ...enrolment.class, gradingPeriods: "whole-course" } },
            "under_review",
        );
        expect(getNextStep([whole])).toMatchObject({ termKey: "prelim", termLabel: null });
    });
});
