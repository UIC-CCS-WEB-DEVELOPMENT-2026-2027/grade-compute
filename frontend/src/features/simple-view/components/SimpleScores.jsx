// "My scores" in Simple view (F29): one term's tasks under their criterion's
// name, without weights.
import { PlusIcon } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { taskName } from "@/features/term-records/lib/taskText";
import { toTaskList } from "@/lib/grades";
import { getClosedMessage, showsExpected } from "@/lib/gradeStatus";
import { getRuleSettings } from "@/lib/ruleSettings";
import { AskTeacher } from "./AskTeacher";
import { SimpleScoreRow } from "./SimpleScoreRow";

// termKey: the term. termLabel: its name, or null with one period.
// criteria: the rule's deepest ones. questions: the student's about this
// subject. saver: the page's useScoreSaver, so a score that wasn't saved is
// still there after another term. onRefused(): the subject has just closed.
// onAddTask(): opens the form for a task of the student's own.
export function SimpleScores({
    enrolment,
    termKey,
    termLabel,
    criteria,
    questions,
    saver,
    onRefused,
    onAddTask,
}) {
    const canEdit = getClosedMessage(enrolment, termKey) === null;
    const isReleased = !showsExpected(enrolment, termKey);
    const zeroEmpty = getRuleSettings(enrolment.rule).emptyTasks === "zero";
    const termGrades = enrolment.grades?.[termKey] ?? {};
    const groups = criteria
        .map((criterion) => ({
            criterion,
            tasks: toTaskList(termGrades[criterion.id]).map((task) =>
                saver.withUnsaved(criterion.id, task),
            ),
        }))
        .filter(({ tasks }) => tasks.length > 0);
    // Tasks stored under criteria that are no longer in this rule.
    const counted = new Set(criteria.map(({ id }) => id));
    const hidden = Object.entries(termGrades)
        .filter(([id]) => !counted.has(id))
        .reduce((total, [, tasks]) => total + toTaskList(tasks).length, 0);

    return (
        <section aria-labelledby="my-scores" className="flex flex-col gap-4">
            <h2 id="my-scores" className="m-0 type-section-title text-foreground">
                My scores
            </h2>
            {groups.length === 0 && (
                <EmptyState
                    title={canEdit ? "No scores here yet" : "No scores here"}
                    description={
                        canEdit
                            ? enrolment.class.isProfessorsClass
                                ? "Your teacher's tasks show here. You can add your own too."
                                : "Add a task, then type your score."
                            : undefined
                    }
                    actions={
                        canEdit && (
                            <Button type="button" onClick={onAddTask}>
                                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                                Add my own task
                            </Button>
                        )
                    }
                />
            )}
            {groups.map(({ criterion, tasks }) => (
                <div key={criterion.id} className="flex flex-col gap-3">
                    <h3 className="m-0 type-card-title text-muted-foreground">
                        {criterion.path.join(" › ")}
                    </h3>
                    <ul className="m-0 flex list-none flex-col gap-3 p-0">
                        {tasks.map((task) => {
                            const name = taskName(task, criterion.name);
                            const problem = saver.getProblem(criterion.id, task);
                            return (
                                <SimpleScoreRow
                                    key={task.id}
                                    task={task}
                                    name={name}
                                    canEdit={canEdit}
                                    isReleased={isReleased}
                                    termLabel={termLabel}
                                    zeroEmpty={zeroEmpty}
                                    error={problem?.message ?? ""}
                                    acceptTyping={(text) =>
                                        saver.checkScore(criterion.id, task.id, text)
                                    }
                                    onSave={(text) =>
                                        saver.saveTaskScore(criterion.id, task.id, text)
                                    }
                                    whenSaved={() => saver.whenSaved(criterion.id, task.id)}
                                    onRetry={
                                        problem?.canRetry
                                            ? () => saver.retry(criterion.id, task.id)
                                            : null
                                    }
                                >
                                    <AskTeacher
                                        enrolment={enrolment}
                                        termKey={termKey}
                                        task={task}
                                        name={name}
                                        questions={questions}
                                        onRefused={onRefused}
                                    />
                                </SimpleScoreRow>
                            );
                        })}
                    </ul>
                </div>
            ))}
            {hidden > 0 && (
                <p className="m-0 type-body text-muted-foreground">
                    {hidden === 1
                        ? "1 task is hidden because the grading rule changed. It doesn't count."
                        : `${hidden} tasks are hidden because the grading rule changed. They don't count.`}
                </p>
            )}
        </section>
    );
}
