import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { DraftInput } from "@/components/DraftInput";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { DisclosureTrigger } from "@/components/DisclosureTrigger";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { toTaskList, updateTermTasks, withStudentScore } from "@/lib/grades";
import { formatPercent, getHierarchyRows, getRuleLeaves, ruleToTree } from "@/lib/rules";
import { validateScore } from "@/lib/scores";
import { useApiAction } from "@/hooks/useApiAction";
import { describeApiError } from "@/services/apiErrors";
import { addCustomTask, saveScore } from "@/services/enrolments";
import { cn } from "@/lib/utils";

// The API's field names for a custom task, and the form's messages.
const TASK_FIELD_MESSAGES = {
    title: "Please enter a task name.",
    maxScore: "Please enter a whole-number maximum score greater than zero.",
};

function termKey(term) {
    return term.toLowerCase();
}

function taskName(task, category) {
    const title = task.title ?? `${category} ${task.sequenceNumber ?? ""}`.trim();
    return task.description ? `${title} - ${task.description}` : title;
}

function hasOfficialScore(task) {
    return task?.officialScore !== null && task?.officialScore !== undefined;
}

// Sections come from the subject's grading rule: one per deepest criterion
// (e.g. AT, TLA, Exam, or any custom criterion). Tasks are stored under the
// criterion's id in each term.
// enrolment: the subject's record from the API. onEnrolmentChange(update):
// changes the page's copy, so the gauges and the chart follow at once.
// A score shows as soon as it's committed and is then saved; if the API
// says no (422) it goes back, and if the API can't be reached it stays, with
// Try again.
export function CurrentTermRecords({ enrolment, onEnrolmentChange, term = "Prelim" }) {
    const [taskNameInput, setTaskNameInput] = useState("");
    const [taskMaxScore, setTaskMaxScore] = useState("");
    const [taskCategory, setTaskCategory] = useState("");
    const [showAddTask, setShowAddTask] = useState(false);
    const [showBreakdown, setShowBreakdown] = useState(false);
    const [saveError, setSaveError] = useState("");
    const [addTaskError, setAddTaskError] = useState("");
    const [invalidScoreId, setInvalidScoreId] = useState("");
    // Score saves on their way, and the last one that couldn't reach the API.
    const [savingScores, setSavingScores] = useState(0);
    const [unsavedScore, setUnsavedScore] = useState(null);
    const taskSave = useApiAction((values) => addCustomTask(enrolment.id, values));
    // The message a wrong score box points to (aria-describedby, AX15).
    const saveErrorId = useId();
    // Raised by the empty term's "Add custom task" to put focus in the form.
    const [taskFormFocus, setTaskFormFocus] = useState(0);
    const taskFormRef = useRef(null);
    useEffect(() => {
        if (taskFormFocus) taskFormRef.current?.elements.namedItem("taskName")?.focus();
    }, [taskFormFocus]);

    const studentRecord = enrolment;
    const rule = enrolment?.rule;
    const criteria = getRuleLeaves(rule);
    const criteriaIds = new Set(criteria.map((criterion) => criterion.id));
    const selectedCategory = criteriaIds.has(taskCategory) ? taskCategory : (criteria[0]?.id ?? "");
    const currentTerm = studentRecord?.grades?.[termKey(term)] ?? {};
    const tasksFor = (criterionId) => toTaskList(currentTerm[criterionId]);
    // A term with no tasks at all shows one message instead of one per criterion (F23).
    const termIsEmpty = criteria.every((criterion) => tasksFor(criterion.id).length === 0);

    // Tasks stored under criteria that are no longer in this rule.
    const uncountedTasks = Object.entries(currentTerm)
        .filter(([criterionId]) => !criteriaIds.has(criterionId))
        .reduce((total, [, tasks]) => total + toTaskList(tasks).length, 0);

    // Changes one criterion's tasks in this term, on the page's copy.
    function changeTasks(criterionId, update) {
        onEnrolmentChange((record) => updateTermTasks(record, termKey(term), criterionId, update));
    }

    function replaceTask(criterionId, taskId, task) {
        changeTasks(criterionId, (tasks) =>
            tasks.map((item) => (item.id === taskId ? task : item)),
        );
    }

    // Checks a typed score. Shows the problem and returns false if it is not
    // valid, so the keystroke is rejected (or the save is skipped).
    function checkScore(criterionId, taskId, value) {
        const selectedAssessment = tasksFor(criterionId).find((task) => task.id === taskId);
        const scoreId = `${criterionId}-${taskId}`;

        if (hasOfficialScore(selectedAssessment)) {
            setInvalidScoreId(scoreId);
            setSaveError("This score is locked because it was recorded by a professor.");
            return false;
        }

        const check = validateScore(value, selectedAssessment?.maxScore);
        if (!check.ok) {
            setInvalidScoreId(scoreId);
            setSaveError(`Enter a score between 0 and ${check.maxScore}.`);
            return false;
        }

        setInvalidScoreId("");
        setSaveError("");
        return true;
    }

    // Saves a score. Called by DraftInput when the box loses focus (or on
    // Enter), not on every keystroke, so the grade and the target
    // celebration only update once the student has finished typing.
    async function saveTaskScore(criterionId, taskId, text) {
        if (!checkScore(criterionId, taskId, text)) return;
        const saved = tasksFor(criterionId).find((task) => task.id === taskId);
        replaceTask(criterionId, taskId, withStudentScore(saved, text));
        setUnsavedScore(null);
        setSavingScores((count) => count + 1);
        try {
            replaceTask(criterionId, taskId, await saveScore(enrolment.id, taskId, text));
        } catch (failure) {
            const problem = describeApiError(failure);
            if (!problem) return;
            setInvalidScoreId(`${criterionId}-${taskId}`);
            if (problem.status === 422) {
                // The API said no: back to the saved score, with its reason.
                replaceTask(criterionId, taskId, saved);
                setSaveError(problem.fieldErrors.studentReportedScore ?? problem.message);
            } else {
                setSaveError(problem.message);
                if (problem.canRetry) setUnsavedScore({ criterionId, taskId, text });
            }
        } finally {
            setSavingScores((count) => count - 1);
        }
    }

    async function submitCustomTask(event) {
        event.preventDefault();
        if (taskSave.pending) return;
        const name = taskNameInput.trim();
        const maxScore = Number(taskMaxScore);
        if (!selectedCategory) {
            setAddTaskError("This subject's grading rule has no criteria to add tasks to.");
            return;
        }
        if (!name) {
            setAddTaskError("Please enter a task name.");
            event.currentTarget.elements.namedItem("taskName")?.focus();
            return;
        }
        if (!taskMaxScore || !Number.isInteger(maxScore) || maxScore <= 0) {
            setAddTaskError("Please enter a whole-number maximum score greater than zero.");
            event.currentTarget.elements.namedItem("taskMaxScore")?.focus();
            return;
        }

        setAddTaskError("");
        const criterionKey = selectedCategory;
        const result = await taskSave.run({
            term: termKey(term),
            criterionKey,
            title: name,
            maxScore,
        });
        if (result.ok) {
            changeTasks(criterionKey, (tasks) => [...tasks, result.data]);
            setTaskNameInput("");
            setTaskMaxScore("");
            setShowAddTask(false);
            return;
        }
        if (!result.error) return;
        const field = Object.keys(result.error.fieldErrors)[0];
        setAddTaskError(TASK_FIELD_MESSAGES[field] ?? result.error.message);
    }

    if (!studentRecord) {
        return (
            <section className="mt-8 w-full type-body text-primary md:mt-10" role="alert">
                This subject has no student record to display.
            </section>
        );
    }

    if (!rule) {
        return (
            <section className="mt-8 w-full md:mt-10">
                <EmptyState
                    title="This subject's grading rule was deleted"
                    description="Choose another rule for it on the Grade rules page."
                    actions={
                        <Link to="/student/rules" className={cn(buttonVariants(), "no-underline")}>
                            Go to Grade rules
                        </Link>
                    }
                />
            </section>
        );
    }

    // Top-level criteria for the weight summary, e.g. "70% Classwork (70% AT + 30% TLA)".
    const summaryRows = getHierarchyRows(ruleToTree(rule));
    const topLevel = summaryRows
        .map((row, index) => ({ row, index }))
        .filter(({ row }) => row.depth === 1)
        .map(({ row, index }) => {
            const children = [];
            for (
                let next = index + 1;
                next < summaryRows.length && summaryRows[next].depth > 1;
                next += 1
            ) {
                if (summaryRows[next].depth === 2) children.push(summaryRows[next]);
            }
            return { ...row, children };
        });

    return (
        <section className="mt-8 w-full md:mt-10">
            <header>
                <h2 className="m-0 type-section-title text-foreground">Current Term Records</h2>
                <p className="mt-2 mb-4 type-small text-muted-foreground">
                    Professor records stay locked. Your own entries stay private.
                </p>
            </header>

            <div className="relative flex flex-wrap items-center justify-between gap-5 rounded-lg border border-border bg-card px-5 py-4 max-sm:gap-2 max-sm:px-3">
                {topLevel.map((group, index) => (
                    <div className="flex items-center gap-5 max-sm:gap-2" key={group.id}>
                        {index > 0 && (
                            <span className="absolute left-1/2 -translate-x-1/2 type-body text-muted-foreground max-sm:static max-sm:translate-x-0">
                                +
                            </span>
                        )}
                        <div className="flex items-center gap-3 max-sm:gap-2">
                            <strong className="type-section-title whitespace-nowrap text-primary">
                                {formatPercent(group.shareOfParent)}
                            </strong>
                            <div className="flex flex-col gap-1">
                                <span className="type-small font-semibold text-foreground">
                                    {group.name}
                                </span>
                                <small className="type-small text-muted-foreground">
                                    {group.children.length
                                        ? group.children
                                              .map(
                                                  (child) =>
                                                      `${formatPercent(child.shareOfParent)} ${child.name}`,
                                              )
                                              .join(" + ")
                                        : `${term} tasks`}
                                </small>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <p className="mt-4 mb-5 type-small text-muted-foreground">
                Review official scores, add your own notes, and create custom tasks for this term.
            </p>

            <Card className="gap-0 py-0">
                <div className="flex min-h-10 items-center justify-between gap-2.5 border-b border-border bg-highlight-soft px-4 py-3 type-small tracking-wide text-muted-foreground">
                    <span>{term.toUpperCase()} · SCORES &amp; TASKS</span>
                    <span className="whitespace-nowrap">Score / Max</span>
                </div>

                {termIsEmpty && (
                    <div className="p-4">
                        <EmptyState
                            title={`No ${term} tasks yet`}
                            description="Your professor's tasks show here when they're posted. You can also add your own."
                            actions={
                                <Button
                                    type="button"
                                    onClick={() => {
                                        setSaveError("");
                                        setAddTaskError("");
                                        setShowAddTask(true);
                                        setTaskFormFocus((count) => count + 1);
                                    }}
                                >
                                    Add custom task
                                </Button>
                            }
                        />
                    </div>
                )}

                {!termIsEmpty &&
                    criteria.map((criterion) => {
                        const category = criterion.name;
                        const categoryTasks = tasksFor(criterion.id);
                        return (
                            <section className="group/section" key={criterion.id}>
                                {/* Hidden, as before: the rows name their criterion. */}
                                <h3 className="hidden">{criterion.path.join(" › ")}</h3>
                                {categoryTasks.length ? (
                                    categoryTasks.map((task) => {
                                        const name = taskName(task, category);
                                        const displayName =
                                            task.isCustomTask &&
                                            !name.toLowerCase().startsWith(category.toLowerCase())
                                                ? `${category} - ${name}`
                                                : name;
                                        const isOfficialLocked = hasOfficialScore(task);
                                        return (
                                            <div
                                                className={cn(
                                                    "flex min-h-20 items-center justify-between gap-4 border-b border-border bg-card px-4 py-3.5 group-last-of-type/section:border-b-0 task-highlighted:animate-record-highlight max-sm:flex-col max-sm:items-start max-sm:gap-2.5 max-sm:px-2.5 motion-reduce:task-highlighted:animate-none motion-reduce:task-highlighted:bg-highlight-soft",
                                                    task.isCustomTask && "bg-secondary/40",
                                                )}
                                                key={task.id}
                                                data-task-id={task.id}
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <h3 className="m-0 type-body font-semibold wrap-anywhere text-foreground">
                                                        {displayName}
                                                    </h3>
                                                    <p className="mt-1.5 type-small text-muted-foreground">
                                                        {task.isCustomTask ? (
                                                            <>
                                                                <Badge
                                                                    variant="outline"
                                                                    className="mr-1.5 border-self-reported/40 bg-card text-self-reported-foreground"
                                                                >
                                                                    Custom Addition
                                                                </Badge>{" "}
                                                                Student-created · Private
                                                            </>
                                                        ) : !isOfficialLocked ? (
                                                            <>
                                                                <Badge
                                                                    variant="outline"
                                                                    className="mr-1.5 border-self-reported/40 bg-card text-self-reported-foreground"
                                                                >
                                                                    Self Reported
                                                                </Badge>{" "}
                                                                Student entry · Not an official
                                                                grade
                                                            </>
                                                        ) : (
                                                            "Professor-recorded assessment"
                                                        )}
                                                    </p>
                                                </div>
                                                <div className="flex min-w-24 shrink-0 flex-col items-end gap-1.5 max-sm:min-w-0 max-sm:items-start">
                                                    <strong className="type-body font-semibold text-foreground tabular-nums">
                                                        {isOfficialLocked
                                                            ? `${task.officialScore} / ${task.maxScore}`
                                                            : "—"}
                                                    </strong>
                                                    <small className="type-small text-muted-foreground">
                                                        {isOfficialLocked
                                                            ? "Locked · Official"
                                                            : "No official score"}
                                                    </small>
                                                </div>
                                                {!isOfficialLocked ? (
                                                    <div className="shrink-0">
                                                        <InputGroup className="w-36 border-self-reported bg-card has-aria-invalid:bg-warning-soft max-md:w-44">
                                                            <DraftInput
                                                                type="text"
                                                                inputMode="numeric"
                                                                min="0"
                                                                max={task.maxScore}
                                                                placeholder="Add Score"
                                                                aria-label={`Private score for ${displayName}`}
                                                                aria-invalid={
                                                                    invalidScoreId ===
                                                                    `${criterion.id}-${task.id}`
                                                                }
                                                                aria-describedby={
                                                                    invalidScoreId ===
                                                                        `${criterion.id}-${task.id}` &&
                                                                    saveError
                                                                        ? saveErrorId
                                                                        : undefined
                                                                }
                                                                value={task.studentReportedScore}
                                                                acceptTyping={(text) =>
                                                                    checkScore(
                                                                        criterion.id,
                                                                        task.id,
                                                                        text,
                                                                    )
                                                                }
                                                                onCommit={(text) =>
                                                                    saveTaskScore(
                                                                        criterion.id,
                                                                        task.id,
                                                                        text,
                                                                    )
                                                                }
                                                                className="text-center text-primary tabular-nums"
                                                            />
                                                            <InputGroupAddon
                                                                align="inline-end"
                                                                className="gap-2 text-muted-foreground tabular-nums"
                                                            >
                                                                <span>/</span>
                                                                <span className="min-w-8 text-center">
                                                                    {task.maxScore ?? "Max"}
                                                                </span>
                                                            </InputGroupAddon>
                                                        </InputGroup>
                                                    </div>
                                                ) : null}
                                            </div>
                                        );
                                    })
                                ) : (
                                    <p className="m-0 px-4 py-3.5 type-small text-muted-foreground">
                                        No {category} records for {term} yet.
                                    </p>
                                )}
                            </section>
                        );
                    })}

                {uncountedTasks > 0 && (
                    <p className="m-0 px-4 py-3.5 type-small text-muted-foreground">
                        {uncountedTasks} task{uncountedTasks === 1 ? "" : "s"} from criteria that
                        are no longer in this subject&apos;s grading rule{" "}
                        {uncountedTasks === 1 ? "is" : "are"} hidden and not counted.
                    </p>
                )}

                {showAddTask && (
                    <form
                        ref={taskFormRef}
                        className="flex flex-wrap items-start gap-2 border-y border-border bg-muted px-4 py-3.5"
                        onSubmit={submitCustomTask}
                        noValidate
                    >
                        <NativeSelect
                            value={selectedCategory}
                            onChange={(event) => setTaskCategory(event.target.value)}
                            aria-label="Sandbox task category"
                            className="max-w-full bg-card"
                        >
                            {criteria.map((criterion) => (
                                <NativeSelectOption key={criterion.id} value={criterion.id}>
                                    {criterion.path.join(" › ")}
                                </NativeSelectOption>
                            ))}
                        </NativeSelect>
                        <Field
                            data-invalid={addTaskError === "Please enter a task name."}
                            className="min-w-45 flex-1 gap-1"
                        >
                            <Input
                                type="text"
                                name="taskName"
                                placeholder="Task name"
                                value={taskNameInput}
                                aria-invalid={addTaskError === "Please enter a task name."}
                                onChange={(event) => {
                                    setTaskNameInput(event.target.value);
                                    setAddTaskError("");
                                }}
                                aria-label="Sandbox task name"
                                className="bg-card"
                            />
                            {addTaskError === "Please enter a task name." && (
                                <FieldError>{addTaskError}</FieldError>
                            )}
                        </Field>
                        <Field
                            data-invalid={addTaskError.startsWith("Please enter a whole-number")}
                            className="w-32 gap-1"
                        >
                            <Input
                                type="text"
                                name="taskMaxScore"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                placeholder="Max score"
                                value={taskMaxScore}
                                onChange={(event) => {
                                    const value = event.target.value;
                                    if (/^\d*$/.test(value)) {
                                        setTaskMaxScore(value);
                                        setAddTaskError("");
                                    }
                                }}
                                aria-invalid={addTaskError.startsWith(
                                    "Please enter a whole-number",
                                )}
                                aria-label="Maximum score"
                                className="bg-card"
                            />
                            {addTaskError.startsWith("Please enter a whole-number") && (
                                <FieldError>{addTaskError}</FieldError>
                            )}
                        </Field>
                        <Button type="submit" disabled={taskSave.pending}>
                            {taskSave.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {taskSave.pending ? "Adding…" : "Add"}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            className="bg-card"
                            onClick={() => {
                                setShowAddTask(false);
                                setTaskNameInput("");
                                setTaskMaxScore("");
                                setAddTaskError("");
                            }}
                        >
                            Cancel
                        </Button>
                        {/* Anything that isn't about one field: no criteria, or the API's message. */}
                        {addTaskError &&
                            addTaskError !== "Please enter a task name." &&
                            !addTaskError.startsWith("Please enter a whole-number") && (
                                <FieldError className="basis-full">{addTaskError}</FieldError>
                            )}
                        <ServerStartingNotice
                            show={taskSave.isSlow}
                            className="m-0 basis-full empty:hidden"
                        />
                    </form>
                )}

                {saveError && (
                    <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
                        <p
                            id={saveErrorId}
                            className="m-0 type-small text-destructive"
                            role="alert"
                        >
                            {saveError}
                        </p>
                        {unsavedScore && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    saveTaskScore(
                                        unsavedScore.criterionId,
                                        unsavedScore.taskId,
                                        unsavedScore.text,
                                    )
                                }
                            >
                                Try again
                            </Button>
                        )}
                    </div>
                )}
                <p
                    role="status"
                    className="m-0 px-4 pt-3 type-small text-muted-foreground empty:hidden"
                >
                    {savingScores > 0 ? "Saving…" : ""}
                </p>
                <div className="p-4">
                    <Button
                        type="button"
                        variant="outline"
                        className="w-full border-dashed border-self-reported text-self-reported-foreground hover:bg-secondary/40 hover:text-self-reported-foreground aria-expanded:bg-transparent"
                        onClick={() => {
                            setSaveError("");
                            setAddTaskError("");
                            setShowAddTask((shown) => !shown);
                        }}
                        aria-expanded={showAddTask}
                    >
                        {showAddTask ? "Close" : "+ Add Custom Task"}
                    </Button>
                </div>
            </Card>

            <Collapsible open={showBreakdown} onOpenChange={setShowBreakdown} className="mt-3">
                {/* The label wraps, so the page doesn't scroll sideways at 320 (AX7). */}
                <DisclosureTrigger className="-ml-2 h-auto min-h-control py-1.5 text-left whitespace-normal">
                    {showBreakdown
                        ? "Hide Official Grade Breakdown"
                        : "View Complete Official Grade Breakdown"}
                </DisclosureTrigger>
                <p className="m-0 mt-1 type-small text-muted-foreground">
                    ⓘ Sandbox edits cannot change these records.
                </p>

                <CollapsibleContent className="mt-2 flex flex-col gap-4 pt-2 pb-4.5">
                    <p className="m-0 type-small text-muted-foreground">
                        All professor-recorded assessments used by the calculator are listed here.
                        Private task notes above are excluded.
                    </p>
                    {criteria.map((criterion) => {
                        const tasks = tasksFor(criterion.id).filter((task) => !task.isCustomTask);
                        return (
                            <section
                                className="rounded-lg border border-border bg-card px-4 py-3.5 max-sm:p-3"
                                key={criterion.id}
                            >
                                <div className="mb-2 flex items-center justify-between gap-3 border-b border-border pb-2.5 max-sm:gap-1.5">
                                    <div className="flex min-w-0 items-center gap-2">
                                        <span className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-muted type-small font-semibold text-primary">
                                            {criterion.name.charAt(0).toUpperCase()}
                                        </span>
                                        <h3 className="m-0 type-card-title text-foreground">
                                            {criterion.path.join(" › ")}
                                        </h3>
                                    </div>
                                    <Badge
                                        variant="secondary"
                                        className="shrink-0 bg-muted text-muted-foreground"
                                    >
                                        {formatPercent(criterion.effectiveShare)} of term grade
                                    </Badge>
                                </div>
                                {tasks.length ? (
                                    tasks.map((task) => (
                                        <div
                                            className="flex min-h-14 items-center justify-between gap-4 border-b border-border px-0.5 py-2.5 last:border-b-0 max-sm:gap-2.5"
                                            key={task.id}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="m-0 type-body wrap-anywhere text-foreground">
                                                    {term} · {taskName(task, criterion.name)}
                                                </p>
                                                <p className="m-0 mt-1 type-small text-muted-foreground">
                                                    {hasOfficialScore(task)
                                                        ? "Recorded by professor"
                                                        : "Awaiting professor score"}
                                                </p>
                                            </div>
                                            <div className="shrink-0 text-right">
                                                <strong className="block type-body font-semibold text-primary tabular-nums">
                                                    {hasOfficialScore(task)
                                                        ? `${task.officialScore} / ${task.maxScore}`
                                                        : "—"}
                                                </strong>
                                                <span className="mt-1 block type-small text-muted-foreground">
                                                    {hasOfficialScore(task)
                                                        ? "Locked · Official"
                                                        : "Not yet recorded"}
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <p className="m-0 py-3 type-small text-muted-foreground">
                                        No official {criterion.name} records for {term}.
                                    </p>
                                )}
                            </section>
                        );
                    })}
                </CollapsibleContent>
            </Collapsible>
        </section>
    );
}
