// Target Grade Sandbox for one subject and term. Works with any grading
// rule: each deepest criterion of the rule gets its own row.
// The math lives in lib/sandbox.js. Sandbox settings and draft scores
// are private to the student and never change official scores. Draft
// scores are stored apart from the real scores and are used only here.
import { useId, useState } from "react";
import { getCourseGoal, getFollowedTargets, hasSavedGoal, setCourseGoal } from "@/lib/courseGoal";
import { calculateOfficialGrade, calculateUnofficialGrade } from "@/lib/grades";
import {
    getSandboxPlan,
    setDraftScore,
    updateSandboxSettings,
    withDraftScores,
} from "@/lib/sandbox";
import { getRuleSettings } from "@/lib/ruleSettings";
import { focusTaskRow } from "@/lib/dom/focusTask";
import { getGradeHistory, getPlanPoints } from "@/lib/history";
import { validateScore } from "@/lib/scores";
import { getSandboxTarget } from "@/lib/targets";
import { getClassTerms, getTermLabel } from "@/lib/terms";
import { HistoryChart } from "@/components/history-chart/HistoryChart";
import { GradeGauge } from "@/components/GradeGauge";
import { RuleProblem } from "@/components/RuleProblem";
import { DisclosureTrigger } from "@/components/DisclosureTrigger";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { Field, FieldLabel } from "@/components/ui/field";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
} from "@/components/ui/input-group";
import { Button } from "@/components/ui/button";
import { CoursePlan } from "./CoursePlan";
import { DraftScores } from "./DraftScores";
import { SandboxCriteriaTable } from "./SandboxCriteriaTable";
import { SandboxResult } from "./SandboxResult";

// A step heading inside a sandbox card, numbered for the three steps.
function SandboxStep({ id, number, children }) {
    return (
        <h2 id={id} className="m-0 flex items-center gap-3 type-section-title text-foreground">
            {number && (
                <span
                    aria-hidden="true"
                    className="inline-grid size-9 shrink-0 place-items-center rounded-lg bg-secondary type-card-title text-primary"
                >
                    {number}
                </span>
            )}
            {number && <span className="sr-only">Step {number}: </span>}
            {children}
        </h2>
    );
}

// enrolment: the subject to plan, from the API. onEnrolmentChange(update):
// changes the page's copy, so the plan follows each keystroke; the changes
// are saved together after a short pause by saver (useTermPlanSaver), which the
// page holds so an unsaved change outlives this component.
// termKey: "prelim" | "midterm" | "finals".
export function TargetGradeSandbox({ enrolment, onEnrolmentChange, saver, termKey = "prelim" }) {
    const [saveError, setSaveError] = useState("");
    const [targetInput, setTargetInput] = useState(null);
    const [targetError, setTargetError] = useState("");
    const [invalidScoreId, setInvalidScoreId] = useState("");
    // The message a wrong draft-score box points to (aria-describedby, AX15).
    const saveErrorId = useId();

    const terms = getClassTerms(enrolment?.class?.gradingPeriods);
    const termLabel = getTermLabel(termKey, terms);
    const studentRecord = enrolment;
    const rule = enrolment?.rule;

    if (!studentRecord) {
        return (
            <p className="m-0 type-body text-muted-foreground">
                This subject is not available for your account.
            </p>
        );
    }
    if (enrolment.ruleProblem) {
        return <RuleProblem reader={enrolment.class.isProfessorsClass ? "member" : "owner"} />;
    }
    if (!rule) {
        return (
            <p className="m-0 type-body text-muted-foreground">
                This subject has no grading rule yet. Choose one on the Grade Rules page.
            </p>
        );
    }

    // Draft scores feed the sandbox only: the result, the gauges and the
    // chart use this record. Saved records and official grades never see them.
    const sandboxRecord = withDraftScores(studentRecord, termKey);
    const target = getSandboxTarget(studentRecord, termKey);
    const plan = getSandboxPlan(sandboxRecord, rule, termKey, target);
    const officialGrade = calculateOfficialGrade(studentRecord, termKey, rule);
    const expectedGrade = calculateUnofficialGrade(sandboxRecord, termKey, rule);
    const suggestion = plan.status === "required" ? plan.required : null;
    const historyPoints = getGradeHistory(sandboxRecord, rule, termKey);
    const planPoints = getPlanPoints(
        sandboxRecord,
        rule,
        termKey,
        target,
        historyPoints.length,
    ).points;

    // Shows a change at once and queues it to be saved.
    function saveSettings(updates, term = termKey) {
        onEnrolmentChange((record) => updateSandboxSettings(record, term, updates));
        saver.queue(term, updates);
    }

    function saveCriterion(criterionId, values) {
        saveSettings({ criteria: { [criterionId]: values } });
    }

    function commitTarget() {
        if (targetInput === null) return;
        const value = Number(targetInput);
        if (targetInput.trim() === "" || !Number.isFinite(value) || value < 0 || value > 100) {
            setTargetError("Enter a target grade from 0 to 100.");
            setTargetInput(null);
            return;
        }
        setTargetError("");
        setTargetInput(null);
        saveSettings({ sandboxDesiredFinalGrade: value });
    }

    function saveGoal(goal) {
        onEnrolmentChange((record) => setCourseGoal(record, goal));
        saver.queueGoal(goal);
    }

    // A new goal for the course, and the targets that follow it in any term.
    function changeGoal(goal) {
        saveGoal(goal);
        getFollowedTargets(enrolment, goal)
            .filter(({ from, to }) => from !== to)
            .forEach(({ term, to }) =>
                saveSettings({ sandboxDesiredFinalGrade: to, followsGoal: true }, term),
            );
    }

    // The grade the whole-course plan needs, as this term's target. In a
    // professor's class it follows the goal from now on, so the goal is saved too.
    function takeCourseTarget(grade) {
        setTargetError("");
        setTargetInput(null);
        if (!hasSavedGoal(enrolment)) saveGoal(getCourseGoal(enrolment));
        saveSettings({
            sandboxDesiredFinalGrade: grade,
            ...(enrolment.class.isProfessorsClass && { followsGoal: true }),
        });
    }

    // Stores a draft for the task. The real self-reported score is untouched.
    function saveDraftScore(task, value) {
        const check = validateScore(value, task.maxScore ?? 100);
        if (!check.ok) {
            setInvalidScoreId(task.id);
            setSaveError(`Enter a score between 0 and ${check.maxScore}.`);
            return;
        }
        setInvalidScoreId("");
        setSaveError("");
        onEnrolmentChange((record) => setDraftScore(record, termKey, task.id, value));
        saver.queue(termKey, { draftScores: { [task.id]: value } });
    }

    // A term with no tasks yet: the plan rests on the one task each criterion
    // starts with, which the note says until step 2 changes it (F23).
    const assumesOneTaskEach =
        plan.criteria.length > 0 &&
        plan.criteria.every(
            (criterion) => criterion.tasks.length === 0 && criterion.upcoming === 1,
        );

    return (
        // Layout follows the space next to the sidebar, not the window width.
        <div className="@container text-foreground">
            <div className="flex flex-col gap-6">
                {/* The answer first, at every width. */}
                <div className="flex flex-col gap-3">
                    {assumesOneTaskEach && (
                        <Alert>
                            <AlertDescription>
                                No {termLabel} tasks yet, so this plan assumes one task per
                                criterion. Change it in step 2.
                            </AlertDescription>
                        </Alert>
                    )}
                    <SandboxResult plan={plan} termLabel={termLabel} />
                    {saver.error ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <p role="alert" className="m-0 type-small text-destructive">
                                Your plan wasn&apos;t saved. {saver.error.message}
                            </p>
                            {(saver.error.canRetry || saver.error.status === null) && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={saver.retry}
                                >
                                    Try again
                                </Button>
                            )}
                        </div>
                    ) : (
                        <p
                            role="status"
                            className="m-0 type-small text-muted-foreground empty:hidden"
                        >
                            {saver.saving ? "Saving…" : ""}
                        </p>
                    )}
                </div>

                <div className="flex min-w-0 flex-col gap-6">
                    {/* Step 1: target and current grades */}
                    <section aria-labelledby="sandbox-step-target">
                        <Card className="gap-0">
                            <CardContent className="flex flex-col gap-5">
                                <SandboxStep id="sandbox-step-target" number={1}>
                                    Set your {termLabel} target
                                </SandboxStep>
                                <div className="grid grid-cols-2 items-center gap-x-4 gap-y-6 @xl:grid-cols-3">
                                    <Field className="gap-2 @max-xl:col-span-2">
                                        <FieldLabel
                                            htmlFor="sandbox-target-grade"
                                            className="font-semibold text-foreground"
                                        >
                                            {termLabel} target grade
                                        </FieldLabel>
                                        <InputGroup className="max-w-40 has-[[data-slot][aria-invalid=true]]:bg-warning-soft">
                                            <InputGroupInput
                                                id="sandbox-target-grade"
                                                className="font-semibold"
                                                type="number"
                                                min="0"
                                                max="100"
                                                step="any"
                                                value={targetInput ?? String(target)}
                                                aria-invalid={Boolean(targetError)}
                                                aria-describedby={
                                                    targetError
                                                        ? "sandbox-target-error"
                                                        : "sandbox-target-hint"
                                                }
                                                onChange={(event) => {
                                                    setTargetInput(event.target.value);
                                                    setTargetError("");
                                                }}
                                                onBlur={commitTarget}
                                                onKeyDown={(event) => {
                                                    if (event.key === "Enter")
                                                        event.currentTarget.blur();
                                                }}
                                            />
                                            <InputGroupAddon align="inline-end">
                                                <InputGroupText aria-hidden="true">
                                                    %
                                                </InputGroupText>
                                            </InputGroupAddon>
                                        </InputGroup>
                                        {targetError ? (
                                            <small
                                                id="sandbox-target-error"
                                                className="type-small text-destructive"
                                                role="alert"
                                            >
                                                {targetError}
                                            </small>
                                        ) : (
                                            <small
                                                id="sandbox-target-hint"
                                                className="type-small text-highlight-text"
                                            >
                                                Yellow marker shows your target
                                            </small>
                                        )}
                                    </Field>
                                    <GradeGauge
                                        label={`${termLabel} official`}
                                        grade={officialGrade}
                                        target={target}
                                        className="justify-self-center"
                                    />
                                    <GradeGauge
                                        label={`${termLabel} expected`}
                                        grade={expectedGrade}
                                        target={target}
                                        tone="expected"
                                        className="justify-self-center"
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    </section>

                    {/* The plan as a chart: always shown. */}
                    <section id="sandbox-chart" aria-labelledby="sandbox-chart-title">
                        <Card className="gap-0">
                            <CardContent>
                                <SandboxStep id="sandbox-chart-title">
                                    Your plan on a chart
                                </SandboxStep>
                                <p className="m-0 mt-2 mb-4 max-w-prose type-small text-muted-foreground">
                                    Solid line: your {termLabel} grade so far. Dotted line: each
                                    remaining task at the score in your result. The order of
                                    upcoming tasks is a guess, so the end point is what matters.
                                </p>
                                <HistoryChart
                                    points={historyPoints}
                                    planPoints={planPoints}
                                    showPlan
                                    emphasizePlan
                                    target={target}
                                    targetLabel="Target"
                                    termLabel={termLabel}
                                    onSelect={(point) => focusTaskRow(point.taskId)}
                                    heightClass="h-70"
                                    passingGrade={getRuleSettings(rule).passingGrade}
                                />
                            </CardContent>
                        </Card>
                    </section>

                    {/* Step 2: remaining tasks per criterion */}
                    <section aria-labelledby="sandbox-step-remaining">
                        <Card className="gap-0">
                            <CardContent>
                                <SandboxStep id="sandbox-step-remaining" number={2}>
                                    Tell us what is left
                                </SandboxStep>
                                <p className="m-0 mt-2 mb-4 max-w-prose type-small text-muted-foreground">
                                    For each criterion, count the tasks you still expect this term.
                                    If you already know how you will do on one (for example the
                                    exam), enter an expected %. Leave it empty and the sandbox works
                                    it out.
                                </p>
                                <SandboxCriteriaTable
                                    criteria={plan.criteria}
                                    suggestion={suggestion}
                                    onChange={saveCriterion}
                                />
                            </CardContent>
                        </Card>
                    </section>

                    {/* Step 3: try draft scores on tasks already added */}
                    <section aria-labelledby="sandbox-step-drafts">
                        <Card className="gap-0">
                            <CardContent>
                                <SandboxStep id="sandbox-step-drafts" number={3}>
                                    Try draft scores (optional)
                                </SandboxStep>
                                <p className="m-0 mt-2 mb-4 max-w-prose type-small text-muted-foreground">
                                    Type a score on a task you have already added. The grey number
                                    is the score that matches your result. Official scores are
                                    locked.
                                </p>
                                <DraftScores
                                    criteria={plan.criteria}
                                    suggestion={suggestion}
                                    termLabel={termLabel}
                                    invalidScoreId={invalidScoreId}
                                    error={saveError}
                                    errorId={saveErrorId}
                                    onChange={saveDraftScore}
                                />
                                <Collapsible className="mt-5 border-t border-border pt-3">
                                    <DisclosureTrigger className="-ml-2">
                                        How this is calculated
                                    </DisclosureTrigger>
                                    <CollapsibleContent>
                                        <p className="m-0 mt-2 max-w-prose type-small text-muted-foreground">
                                            Each criterion&apos;s grade is the average of its task
                                            percentages, weighted by your grading rule. Scored tasks
                                            stay as they are (official scores first, then your own).
                                            Every remaining task without an expected % gets the same
                                            score, and the sandbox finds the lowest score that
                                            reaches your target. Criteria with no tasks are left out
                                            until you add some. Nothing here changes official
                                            records.
                                        </p>
                                    </CollapsibleContent>
                                </Collapsible>
                            </CardContent>
                        </Card>
                    </section>

                    {/* Every term together, for the course's final grade */}
                    {terms.length > 1 && (
                        <section aria-labelledby="sandbox-course">
                            <Card className="gap-0">
                                <CardContent>
                                    <SandboxStep id="sandbox-course">Whole course</SandboxStep>
                                    <CoursePlan
                                        enrolment={enrolment}
                                        terms={terms}
                                        termKey={termKey}
                                        target={target}
                                        onGoalChange={changeGoal}
                                        onUseTarget={takeCourseTarget}
                                    />
                                </CardContent>
                            </Card>
                        </section>
                    )}
                </div>
            </div>
        </div>
    );
}
