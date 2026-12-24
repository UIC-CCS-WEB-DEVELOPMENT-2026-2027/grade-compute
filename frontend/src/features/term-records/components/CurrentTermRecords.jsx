import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { DisclosureTrigger } from "@/components/DisclosureTrigger";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { toTaskList, updateTermTasks, withStudentScore } from "@/lib/grades";
import { getClosedMessage, showsExpected } from "@/lib/gradeStatus";
import { formatPercent, getHierarchyRows, getRuleLeaves, ruleToTree } from "@/lib/rules";
import { getRuleSettings } from "@/lib/ruleSettings";
import { validateScore } from "@/lib/scores";
import { canAsk, questionsAbout } from "@/lib/questions";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { describeApiError } from "@/services/apiErrors";
import { addCustomTask, saveScore } from "@/services/enrolments";
import { fetchMyQuestions } from "@/services/questions";
import { cn } from "@/lib/utils";
import { AskAboutScoreDialog } from "./AskAboutScoreDialog";
import { QuestionDialog } from "./QuestionDialog";
import { TermTaskRow } from "./TermTaskRow";
import { hasOfficialScore, hasOwnScore, taskName } from "../lib/taskText";

// The API's field names for a custom task, and the form's messages.
const TASK_FIELD_MESSAGES = {
    title: "Please enter a task name.",
    maxScore: "Please enter a whole-number maximum score greater than zero.",
};

function termKey(term) {
    return term.toLowerCase();
}

// One of a released subject's two groups of tasks (F27), named in words as well
// as by its mark's color.
function TaskGroup({ title, description, markClassName, children }) {
    const titleId = useId();
    return (
        <section
            aria-labelledby={titleId}
            className="not-first-of-type:border-t not-first-of-type:border-border"
        >
            <div className="border-b border-border bg-card px-(--card-spacing) pt-5 pb-3">
                <h3
                    id={titleId}
                    className="m-0 flex items-center gap-2 type-card-title text-foreground"
                >
                    <i
                        aria-hidden="true"
                        className={cn("size-2.5 shrink-0 rounded-full", markClassName)}
                    />
                    {title}
                </h3>
                <p className="m-0 mt-1 type-small text-muted-foreground">{description}</p>
            </div>
            {children}
        </section>
    );
}

// Sections come from the subject's grading rule: one per deepest criterion
// (e.g. AT, TLA, Exam, or any custom criterion). Tasks are stored under the
// criterion's id in each term.
// enrolment: the subject's record from the API. onEnrolmentChange(update):
// changes the page's copy, so the gauges and the chart follow at once.
// A score shows as soon as it's committed and is then saved; if the API
// says no (422) it goes back, and if the API can't be reached it stays, with
// Try again.
// Once the final grades are released the tasks are in two groups, and a closed
// subject has nothing to type in or add (F27). onRefused(): a change was
// refused because the subject has just closed (403), so the page reads it again.
// In a professor's class the student can ask about each of the professor's
// tasks until its grades are finalized, also after the semester (F28).
export function CurrentTermRecords({ enrolment, onEnrolmentChange, onRefused, term = "Prelim" }) {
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
    const titleId = useId();
    // The student's questions about their scores, and the one dialog open about
    // them: { kind: "ask" or "see", task, name, button }. The More button that
    // opened it takes the focus back.
    const isProfessorsClass = Boolean(enrolment?.class?.isProfessorsClass);
    const questionsRead = useApiData(
        isProfessorsClass ? ["questions", enrolment.id] : null,
        (signal) => fetchMyQuestions(enrolment.id, { signal }),
    );
    const [questionDialog, setQuestionDialog] = useState(null);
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

    // By the class's grade status, and whether the student can still change it.
    const isReleased = !showsExpected(enrolment);
    const canEdit = getClosedMessage(enrolment) === null;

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
            if (problem.status === 422 || problem.status === 403) {
                // The API said no: back to the saved score, with its reason.
                replaceTask(criterionId, taskId, saved);
                setSaveError(problem.fieldErrors.studentReportedScore ?? problem.message);
                if (problem.status === 403) onRefused?.();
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
        if (result.error.status === 403) onRefused?.();
        const field = Object.keys(result.error.fieldErrors)[0];
        setAddTaskError(TASK_FIELD_MESSAGES[field] ?? result.error.message);
    }

    // The two groups of a released subject (F27): every task of the professor's,
    // and what the student has beside them. While the subject is open the
    // second also has a box for each task without an official score.
    const officialTasks = (criterionId) =>
        tasksFor(criterionId).filter((task) => !task.isCustomTask);
    const ownTasks = (criterionId) =>
        tasksFor(criterionId).filter(
            (task) =>
                task.isCustomTask || hasOwnScore(task) || (canEdit && !hasOfficialScore(task)),
        );

    // What a professor's task's row needs for its More menu (F28). A released
    // task has it on its official row only.
    function questionProps(task, category, group) {
        if (!isProfessorsClass || group === "own") return {};
        // Once final, only the tasks with a question have the menu.
        const withMenu =
            enrolment.class.gradeStatus !== "finalized" || Boolean(questionsRead.data?.length);
        if (task.isCustomTask) return { withMenu };
        const questions = questionsAbout(questionsRead.data, task.id);
        const open = (kind) => (button) =>
            setQuestionDialog({ kind, task, name: taskName(task, category), button });
        return {
            withMenu,
            questionStatus: questions[0]?.status,
            onAsk: canAsk(questions, enrolment.class.gradeStatus) ? open("ask") : null,
            onSeeQuestion: questions.length ? open("see") : null,
        };
    }

    // The rows of each criterion's tasks. listTasks(criterionId): which ones.
    // group: "official" or "own" once released.
    function renderCriteria(listTasks, group) {
        return criteria.map((criterion) => {
            const tasks = listTasks(criterion.id);
            if (!tasks.length && group === "own") return null;
            return (
                <section className="group/section" key={criterion.id}>
                    {/* Hidden, as before: the rows name their criterion. */}
                    <h3 className="hidden">{criterion.path.join(" › ")}</h3>
                    {tasks.length ? (
                        tasks.map((task) => {
                            const isInvalid = invalidScoreId === `${criterion.id}-${task.id}`;
                            return (
                                <TermTaskRow
                                    key={task.id}
                                    task={task}
                                    category={criterion.name}
                                    group={group}
                                    canEdit={canEdit}
                                    zeroEmpty={getRuleSettings(rule).emptyTasks === "zero"}
                                    isInvalid={isInvalid}
                                    errorId={isInvalid && saveError ? saveErrorId : undefined}
                                    acceptTyping={(text) => checkScore(criterion.id, task.id, text)}
                                    onCommit={(text) => saveTaskScore(criterion.id, task.id, text)}
                                    {...questionProps(task, criterion.name, group)}
                                />
                            );
                        })
                    ) : (
                        <p className="m-0 px-(--card-spacing) py-3.5 type-small text-muted-foreground">
                            No {criterion.name} records for {term}
                            {isReleased || !canEdit ? "." : " yet."}
                        </p>
                    )}
                </section>
            );
        });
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
        <>
            <Card className="mt-6 gap-0 py-0" role="region" aria-labelledby={titleId}>
                <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 px-(--card-spacing) pt-(--card-spacing)">
                    <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1.5">
                        <h2 id={titleId} className="m-0 type-section-title text-foreground">
                            Current Term Records
                        </h2>
                        <p className="m-0 type-small text-muted-foreground">
                            Professor records stay locked. Your own entries stay private.
                        </p>
                        {canEdit && (
                            <p className="m-0 type-small text-muted-foreground">
                                Review official scores, add your own notes, and create custom tasks
                                for this term.
                            </p>
                        )}
                    </div>
                    {canEdit && (
                        <Button
                            type="button"
                            variant={showAddTask ? "outline" : "default"}
                            className="shrink-0"
                            onClick={() => {
                                setSaveError("");
                                setAddTaskError("");
                                setShowAddTask((shown) => !shown);
                            }}
                            aria-expanded={showAddTask}
                        >
                            {showAddTask ? "Close" : "+ Add Custom Task"}
                        </Button>
                    )}
                </header>

                {questionsRead.error && !questionsRead.data && (
                    <p
                        role="alert"
                        className="m-0 px-(--card-spacing) pt-4 type-small text-destructive"
                    >
                        Your questions about scores couldn&apos;t be loaded.{" "}
                        <Button type="button" variant="link" onClick={questionsRead.reload}>
                            Try again
                        </Button>
                    </p>
                )}

                <div className="mx-(--card-spacing) my-5 flex flex-wrap items-baseline gap-x-3 gap-y-1.5 rounded-lg border border-primary/20 bg-secondary px-4 py-3">
                    {topLevel.map((group, index) => (
                        <span className="contents" key={group.id}>
                            {index > 0 && (
                                <span className="type-body text-muted-foreground">+</span>
                            )}
                            <span className="flex flex-wrap items-baseline gap-x-1.5">
                                <strong className="type-card-title whitespace-nowrap text-primary">
                                    {formatPercent(group.shareOfParent)}
                                </strong>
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
                            </span>
                        </span>
                    ))}
                </div>

                {canEdit && showAddTask && (
                    <form
                        ref={taskFormRef}
                        className="flex flex-wrap items-start gap-2 border-t border-border bg-muted px-(--card-spacing) py-4"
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

                <div className="flex items-center justify-between gap-2.5 border-y border-border bg-muted px-(--card-spacing) py-3 type-small tracking-wide text-muted-foreground">
                    <span>{term.toUpperCase()} · SCORES &amp; TASKS</span>
                    <span className="whitespace-nowrap">Score / Max</span>
                </div>

                {termIsEmpty && (
                    <div className="p-(--card-spacing)">
                        <EmptyState
                            title={canEdit ? `No ${term} tasks yet` : `No ${term} tasks`}
                            description={
                                canEdit
                                    ? "Your professor's tasks show here when they're posted. You can also add your own."
                                    : "This term has no scores or tasks."
                            }
                            actions={
                                canEdit && (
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
                                )
                            }
                        />
                    </div>
                )}

                {!termIsEmpty && !isReleased && renderCriteria(tasksFor)}
                {!termIsEmpty && isReleased && (
                    <>
                        <TaskGroup
                            title="Official grade"
                            description="Your professor's tasks. Only these make your final grade."
                            markClassName="bg-official"
                        >
                            {renderCriteria(officialTasks, "official")}
                        </TaskGroup>
                        {criteria.some((criterion) => ownTasks(criterion.id).length > 0) && (
                            <TaskGroup
                                title="Not in the official grade"
                                description="Your own scores and tasks. They don't change your final grade."
                                markClassName="bg-self-reported"
                            >
                                {renderCriteria(ownTasks, "own")}
                            </TaskGroup>
                        )}
                    </>
                )}

                {uncountedTasks > 0 && (
                    <p className="m-0 px-(--card-spacing) py-3.5 type-small text-muted-foreground">
                        {uncountedTasks} task{uncountedTasks === 1 ? "" : "s"} from criteria that
                        are no longer in this subject&apos;s grading rule{" "}
                        {uncountedTasks === 1 ? "is" : "are"} hidden and not counted.
                    </p>
                )}

                {canEdit && saveError && (
                    <div className="flex flex-wrap items-center gap-2 px-(--card-spacing) pt-3">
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
                    className="m-0 px-(--card-spacing) py-3 type-small text-muted-foreground empty:hidden"
                >
                    {savingScores > 0 ? "Saving…" : ""}
                </p>
                <Collapsible
                    open={showBreakdown}
                    onOpenChange={setShowBreakdown}
                    className="border-t border-border px-(--card-spacing) py-4"
                >
                    {/* The label wraps, so the page doesn't scroll sideways at 320 (AX7). */}
                    <DisclosureTrigger className="-ml-2 h-auto min-h-control py-1.5 text-left whitespace-normal">
                        {showBreakdown
                            ? "Hide Official Grade Breakdown"
                            : "View Complete Official Grade Breakdown"}
                    </DisclosureTrigger>
                    <p className="m-0 mt-1 type-small text-muted-foreground">
                        ⓘ Sandbox edits cannot change these records.
                    </p>

                    <CollapsibleContent className="flex flex-col gap-4 pt-4">
                        <p className="m-0 type-small text-muted-foreground">
                            All professor-recorded assessments used by the calculator are listed
                            here. Private task notes above are excluded.
                        </p>
                        {criteria.map((criterion) => {
                            const tasks = tasksFor(criterion.id).filter(
                                (task) => !task.isCustomTask,
                            );
                            return (
                                <section
                                    className="rounded-lg border border-border bg-muted px-4 py-3.5 max-sm:p-3"
                                    key={criterion.id}
                                >
                                    <div className="mb-2 flex items-center justify-between gap-3 border-b border-border pb-2.5 max-sm:gap-1.5">
                                        <div className="flex min-w-0 items-center gap-2">
                                            <span className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-card type-small font-semibold text-primary">
                                                {criterion.name.charAt(0).toUpperCase()}
                                            </span>
                                            <h3 className="m-0 type-card-title text-foreground">
                                                {criterion.path.join(" › ")}
                                            </h3>
                                        </div>
                                        <Badge
                                            variant="secondary"
                                            className="shrink-0 bg-card text-muted-foreground"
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
            </Card>

            {questionDialog?.kind === "ask" && (
                <AskAboutScoreDialog
                    enrolmentId={enrolment.id}
                    task={questionDialog.task}
                    name={questionDialog.name}
                    finalFocus={() => questionDialog.button}
                    onRefused={onRefused}
                    onClose={() => setQuestionDialog(null)}
                />
            )}
            {questionDialog?.kind === "see" && (
                <QuestionDialog
                    task={questionDialog.task}
                    name={questionDialog.name}
                    questions={questionsAbout(questionsRead.data, questionDialog.task.id)}
                    finalFocus={() => questionDialog.button}
                    onClose={() => setQuestionDialog(null)}
                />
            )}
        </>
    );
}
