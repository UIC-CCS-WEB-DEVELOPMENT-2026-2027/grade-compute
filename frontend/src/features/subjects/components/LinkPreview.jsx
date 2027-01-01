// What linking the student's own subject to the class they're joining does
// (F4, spec/roles/professor.md §6): the tasks that merge, a choice for each
// of the others, and what else changes. Nothing is saved until the join form
// sends it.
import { useId } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
    NativeSelect,
    NativeSelectOptGroup,
    NativeSelectOption,
} from "@/components/ui/native-select";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { TERM_LABELS, getClassTerms } from "@/lib/terms";
import { getLinkEffects, getPairOptions, getPairWarning } from "../lib/linkPreview";

function formatScore(task) {
    return task.score === null ? "no score" : `${task.score}/${task.maxScore}`;
}

function Heading({ children }) {
    return <h4 className="m-0 type-small font-semibold text-foreground">{children}</h4>;
}

// termLabel: the class's own name for the task's term (spec/roles/professor.md §8).
function MergedTask({ ownTask, task, termLabel, professorName }) {
    return (
        <li className="flex flex-col wrap-anywhere">
            <span className="text-foreground">
                {ownTask.title} · {formatScore(ownTask)}
            </span>
            <span className="text-muted-foreground">
                → {professorName}&apos;s {task.title} ({termLabel})
            </span>
        </li>
    );
}

// One task with no match, and what happens to it.
function UnmatchedTask({ ownTask, tasks, outcomes, onChange }) {
    const id = useId();
    const { action, taskId } = outcomes[ownTask.id];
    const options = getPairOptions(tasks, outcomes, ownTask);
    const paired = options.find((task) => task.id === taskId);
    const note =
        action === "remove"
            ? `This task${ownTask.score === null ? "" : " and your score for it"} will be deleted.`
            : getPairWarning(ownTask, paired);

    function handleChange(event) {
        const { value } = event.target;
        onChange(
            ownTask.id,
            value === "keep" || value === "remove"
                ? { action: value, taskId: null }
                : { action: "pair", taskId: Number(value) },
        );
    }

    return (
        <li>
            <Field className="gap-1.5">
                <FieldLabel htmlFor={id} className="font-normal wrap-anywhere">
                    {ownTask.title} · {formatScore(ownTask)} ({TERM_LABELS[ownTask.term]})
                </FieldLabel>
                <NativeSelect
                    id={id}
                    value={action === "pair" ? taskId : action}
                    onChange={handleChange}
                    aria-describedby={note ? `${id}-note` : undefined}
                    className="w-full bg-card sm:max-w-sm"
                >
                    <NativeSelectOption value="keep">Keep as my own task</NativeSelectOption>
                    {options.length > 0 && (
                        <NativeSelectOptGroup label="Pair with">
                            {options.map((task) => (
                                <NativeSelectOption key={task.id} value={task.id}>
                                    {task.title} ({task.criterionName}, out of {task.maxScore})
                                </NativeSelectOption>
                            ))}
                        </NativeSelectOptGroup>
                    )}
                    <NativeSelectOption value="remove">Remove</NativeSelectOption>
                </NativeSelect>
                {note && <FieldDescription id={`${id}-note`}>{note}</FieldDescription>}
            </Field>
        </li>
    );
}

// found: the join preview. ownSubject: the student's subject to link, one of
// its ownSubjects. outcomes: what happens to each of its tasks
// (lib/linkPreview.js). onChange(ownTaskId, outcome): the student chose.
export function LinkPreview({ found, ownSubject, outcomes, onChange }) {
    const id = useId();
    const teacherWord = useTeacherWord();
    const terms = getClassTerms(found.gradingPeriods);
    // A task in a term the class no longer shows keeps its stored name.
    const nameTerm = (key) => terms.find((term) => term.key === key)?.label ?? TERM_LABELS[key];
    const tasksById = new Map(found.tasks.map((task) => [task.id, task]));
    const merged = ownSubject.tasks.filter((task) => task.matchId !== null);
    const unmatched = ownSubject.tasks.filter((task) => task.matchId === null);

    return (
        <section
            aria-labelledby={`${id}-title`}
            className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 type-small"
        >
            <h3 id={`${id}-title`} className="m-0 type-body font-semibold text-foreground">
                Link {ownSubject.subjectCode} to {found.professorName}&apos;s class
            </h3>
            {merged.length > 0 && (
                <div className="flex flex-col gap-1.5">
                    <Heading>Merged ({merged.length})</Heading>
                    <ul className="m-0 flex list-none flex-col gap-2 p-0">
                        {merged.map((ownTask) => {
                            const task = tasksById.get(ownTask.matchId);
                            return (
                                <MergedTask
                                    key={ownTask.id}
                                    ownTask={ownTask}
                                    task={task}
                                    termLabel={nameTerm(task.term)}
                                    professorName={found.professorName}
                                />
                            );
                        })}
                    </ul>
                </div>
            )}
            {unmatched.length > 0 && (
                <div className="flex flex-col gap-1.5">
                    <Heading>Not matched ({unmatched.length})</Heading>
                    <p className="m-0 text-muted-foreground">
                        Choose what happens to each of these tasks and your score for it.
                    </p>
                    <ul className="m-0 flex list-none flex-col gap-3 p-0">
                        {unmatched.map((ownTask) => (
                            <UnmatchedTask
                                key={ownTask.id}
                                ownTask={ownTask}
                                tasks={found.tasks}
                                outcomes={outcomes}
                                onChange={onChange}
                            />
                        ))}
                    </ul>
                </div>
            )}
            <div className="flex flex-col gap-1.5">
                <Heading>Also changes</Heading>
                <ul className="m-0 flex list-disc flex-col gap-1 pl-5 wrap-anywhere text-muted-foreground">
                    {getLinkEffects(found.ruleName, ownSubject, outcomes, teacherWord).map(
                        (line) => (
                            <li key={line}>{line}</li>
                        ),
                    )}
                </ul>
            </div>
        </section>
    );
}
