// Target Grade Sandbox for one subject and term. Works with any grading
// rule: each deepest criterion of the rule gets its own row.
// The math lives in lib/sandbox.js. Sandbox settings and draft scores
// are private to the student and never change official scores. Draft
// scores are stored apart from the real scores and are used only here.
import { useId, useState } from "react";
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
import { useTermPlanSaver } from "@/features/sandbox/hooks/useTermPlanSaver";
import { DraftScores } from "./DraftScores";
import { SandboxCriteriaTable } from "./SandboxCriteriaTable";
import { SandboxResult } from "./SandboxResult";

// The four step cards: white fading to muted, as before.
const STEP_CARD = "gap-0 bg-linear-145 from-card from-55% to-muted shadow-card";

// A step heading inside a sandbox card, numbered for the three steps.
function SandboxStep({ id, number, children }) {
    return (
        <h2 id={id} className="m-0 flex items-center gap-2 type-card-title text-foreground">
            {number && (
                <span
                    aria-hidden="true"
                    className="inline-grid size-6 shrink-0 place-items-center rounded-full bg-secondary type-caption font-bold text-primary"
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
// are saved together after a short pause (useTermPlanSaver).
// termKey: "prelim" | "midterm" | "finals".
export function TargetGradeSandbox({ enrolment, onEnrolmentChange, termKey = "prelim" }) {
    const saver = useTermPlanSaver(enrolment?.id);
    const [saveError, setSaveError] = useState("");
    const [targetInput, setTargetInput] = useState(null);
    const [targetError, setTargetError] = useState("");
    const [invalidScoreId, setInvalidScoreId] = useState("");
    // The message a wrong draft-score box points to (aria-describedby, AX15).
    const saveErrorId = useId();

    const termLabel = getTermLabel(termKey, getClassTerms(enrolment?.class?.gradingPeriods));
    const studentRecord = enrolment;
    const rule = enrolment?.rule;

    if (!studentRecord) {
        return (
            <p className="m-0 type-body text-muted-foreground">
                This subject is not available for your account.
            </p>
        );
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
    function saveSettings(updates) {
        onEnrolmentChange((record) => updateSandboxSettings(record, termKey, updates));
        saver.queue(termKey, updates);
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
            <div className="flex flex-col gap-6 @2xl:flex-row @2xl:items-start">
                {/* Answer first on phones, on the right on wide screens. */}
                <div className="flex flex-col gap-4 @2xl:order-last @2xl:w-80 @2xl:shrink-0">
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
                        <p role="status" className="m-0 type-small text-muted-foreground">
                            {saver.saving ? "Saving…" : ""}
                        </p>
                    )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-4">
                    {/* Step 1: target and current grades */}
                    <section aria-labelledby="sandbox-step-target">
                        <Card className="gap-0">
                            <CardContent className="grid items-center gap-5 @xl:grid-cols-5">
                                <div className="flex flex-col gap-2 @xl:col-span-2">
                                    <SandboxStep id="sandbox-step-target" number={1}>
                                        Set your {termLabel} target
                                    </SandboxStep>
                                    <Field className="gap-2">
                                        <FieldLabel
                                            htmlFor="sandbox-target-grade"
                                            className="sr-only"
                                        >
                                            {termLabel} target grade
                                        </FieldLabel>
                                        <InputGroup className="max-w-24 border-highlight-strong bg-card has-[[data-slot][aria-invalid=true]]:bg-warning-soft">
                                            <InputGroupInput
                                                id="sandbox-target-grade"
                                                className="font-bold text-primary"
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
                                                <InputGroupText
                                                    className="text-highlight-text"
                                                    aria-hidden="true"
                                                >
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
                                </div>
                                <div className="flex flex-wrap items-center justify-start gap-4 @xl:col-span-3 @xl:justify-evenly">
                                    <GradeGauge
                                        label={`${termLabel} official`}
                                        grade={officialGrade}
                                        target={target}
                                    />
                                    <GradeGauge
                                        label={`${termLabel} expected`}
                                        grade={expectedGrade}
                                        target={target}
                                        tone="expected"
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    </section>

                    {/* The plan as a chart: always shown. */}
                    <section id="sandbox-chart" aria-labelledby="sandbox-chart-title">
                        <Card className={STEP_CARD}>
                            <CardContent>
                                <SandboxStep id="sandbox-chart-title">
                                    Your plan on a chart
                                </SandboxStep>
                                <p className="m-0 mt-1.5 mb-1 max-w-2xl type-small text-muted-foreground">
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
                        <Card className={STEP_CARD}>
                            <CardContent>
                                <SandboxStep id="sandbox-step-remaining" number={2}>
                                    Tell us what is left
                                </SandboxStep>
                                <p className="m-0 mt-1.5 mb-4 max-w-2xl type-small text-muted-foreground">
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
                        <Card className={STEP_CARD}>
                            <CardContent>
                                <SandboxStep id="sandbox-step-drafts" number={3}>
                                    Try draft scores (optional)
                                </SandboxStep>
                                <p className="m-0 mt-1.5 mb-4 type-small text-muted-foreground">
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
                            </CardContent>
                        </Card>
                    </section>

                    <Card size="sm" className="gap-0">
                        <CardContent>
                            <Collapsible>
                                <DisclosureTrigger>How this is calculated</DisclosureTrigger>
                                <CollapsibleContent>
                                    <p className="m-0 mt-3 border-0 border-t border-solid border-border pt-3 type-small text-muted-foreground">
                                        Each criterion&apos;s grade is the average of its task
                                        percentages, weighted by your grading rule. Scored tasks
                                        stay as they are (official scores first, then your own).
                                        Every remaining task without an expected % gets the same
                                        score, and the sandbox finds the lowest score that reaches
                                        your target. Criteria with no tasks are left out until you
                                        add some. Nothing here changes official records.
                                    </p>
                                </CollapsibleContent>
                            </Collapsible>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
