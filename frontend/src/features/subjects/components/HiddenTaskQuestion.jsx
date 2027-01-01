// Where one of the student's own tasks goes when the class doesn't show its
// term (T-JM-147, spec/roles/professor.md §6): asked while linking a subject,
// and on Subject Detail for a task that is there already. Nothing is chosen to
// start with, and each choice says what happens to the task and its score.
import { useId } from "react";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { getPairWarning } from "../lib/linkPreview";

// children: the task's name, then the question when it is asked for each task.
// options: the professor's tasks it can be. outcome: its { action, taskId }
// (lib/linkPreview.js). isMissing: marked, because it still waits for an answer.
// onChange(outcome).
export function HiddenTaskQuestion({
    ownTask,
    options,
    outcome,
    isMissing,
    disabled,
    onChange,
    children,
}) {
    const id = useId();
    const teacher = useTeacherWord();
    const { action, taskId } = outcome;
    const hasScore = ownTask.score !== null;
    const paired = options.find((task) => task.id === taskId);
    const choices = [
        {
            value: "move",
            label: "Move it to Whole course",
            hint: hasScore
                ? "It stays your own task, and your score moves with it."
                : "It stays your own task.",
        },
        options.length > 0 && {
            value: "pair",
            label: `It's the same as my ${teacher}'s task`,
            hint: hasScore
                ? (getPairWarning(ownTask, paired) ?? `Your score goes to your ${teacher}'s task.`)
                : `Your ${teacher}'s task stays, and this one will be deleted.`,
        },
        {
            value: "remove",
            label: "Remove it",
            hint: hasScore
                ? "This task and your score for it will be deleted."
                : "This task will be deleted.",
        },
    ].filter(Boolean);

    function choose(value) {
        // With one task to pair with there is nothing more to choose.
        const only = value === "pair" && options.length === 1 ? options[0].id : null;
        onChange({ action: value, taskId: only });
    }

    return (
        <FieldSet className="gap-2.5" disabled={disabled}>
            <FieldLegend
                variant="label"
                id={`${id}-question`}
                className="mb-2.5 font-normal wrap-anywhere text-foreground"
            >
                {children}
            </FieldLegend>
            <RadioGroup
                aria-labelledby={`${id}-question`}
                value={action ?? ""}
                disabled={disabled}
                onValueChange={choose}
            >
                {choices.map(({ value, label, hint }) => (
                    <Label
                        key={value}
                        className="min-h-11 cursor-pointer gap-3 rounded-md border border-input bg-card px-3 py-2 font-normal has-aria-invalid:border-destructive has-data-checked:border-primary has-data-checked:bg-secondary"
                    >
                        <RadioGroupItem
                            value={value}
                            aria-invalid={(isMissing && action === null) || undefined}
                        />
                        <span className="flex min-w-0 flex-col leading-snug wrap-anywhere text-foreground">
                            {label}
                            <span className="text-muted-foreground">{hint}</span>
                        </span>
                    </Label>
                ))}
            </RadioGroup>
            {action === "pair" && (
                <Field className="gap-1.5">
                    <FieldLabel
                        htmlFor={`${id}-task`}
                        className="font-normal text-muted-foreground"
                    >
                        Your {teacher}&apos;s task
                    </FieldLabel>
                    <NativeSelect
                        id={`${id}-task`}
                        value={taskId ?? ""}
                        aria-invalid={isMissing && taskId === null}
                        onChange={(event) =>
                            onChange({ action, taskId: Number(event.target.value) || null })
                        }
                        className="w-full bg-card sm:max-w-sm"
                    >
                        <NativeSelectOption value="">Choose a task</NativeSelectOption>
                        {options.map((task) => (
                            <NativeSelectOption key={task.id} value={task.id}>
                                {task.title} ({task.criterionName}, out of {task.maxScore})
                            </NativeSelectOption>
                        ))}
                    </NativeSelect>
                </Field>
            )}
        </FieldSet>
    );
}
