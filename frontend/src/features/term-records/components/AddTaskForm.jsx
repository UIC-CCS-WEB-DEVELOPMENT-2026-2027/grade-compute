// Adding a task of the student's own to one term (F8): its criterion, name,
// maximum score and, if they have it, their score. Used by Current Term Records
// and Simple view (F29), where every field has its question above it.
import { useEffect, useId, useRef, useState } from "react";
import { CheckIcon, PlusIcon, XIcon } from "lucide-react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { useSimpleView } from "@/hooks/useSimpleView";
import { validateScore } from "@/lib/scores";
import { addCustomTask } from "@/services/enrolments";

const NO_NAME = "Please enter a task name.";
const NO_MAX_SCORE = "Please enter a whole-number maximum score greater than zero.";
// The API's field names for a custom task, and the form's messages.
const API_FIELDS = {
    title: { field: "name", message: NO_NAME },
    maxScore: { field: "maxScore", message: NO_MAX_SCORE },
};
// The inputs' own names.
const FIELD_NAMES = { name: "taskName", maxScore: "taskMaxScore", score: "taskScore" };

// criteria: the rule's deepest ones. onAdded(criterionId, task, { score,
// another }): the API saved the task. score is what the student typed for it
// ("" for none), still to save; another says the form stays open for the next
// task. onRefused(): the subject has just closed (403). onCancel(): the form's
// Cancel. open: while false nothing shows, but what was typed is kept.
// focusRequest: when it is set (not 0) or changes, focus moves to the name.
export function AddTaskForm({
    enrolment,
    termKey,
    criteria,
    onAdded,
    onRefused,
    onCancel,
    open = true,
    focusRequest = 0,
}) {
    const id = useId();
    const isSimple = useSimpleView();
    const [name, setName] = useState("");
    const [maxScoreText, setMaxScoreText] = useState("");
    const [scoreText, setScoreText] = useState("");
    const [category, setCategory] = useState("");
    // What is wrong: { field: "name", "maxScore", "score" or null, message }.
    const [error, setError] = useState(null);
    // The button that was pressed: whether it adds another after this one.
    const [another, setAnother] = useState(false);
    const taskSave = useApiAction((values) => addCustomTask(enrolment.id, values));
    const formRef = useRef(null);
    useEffect(() => {
        if (focusRequest) formRef.current?.elements.namedItem("taskName")?.focus();
    }, [focusRequest]);

    // A message doesn't outlive closing the form.
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        setError(null);
    }

    const selectedCategory = criteria.some((criterion) => criterion.id === category)
        ? category
        : (criteria[0]?.id ?? "");

    function clear() {
        setName("");
        setMaxScoreText("");
        setScoreText("");
        setError(null);
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (taskSave.pending) return;
        const { elements } = event.currentTarget;
        const refuse = (field, message) => {
            setError({ field, message });
            elements.namedItem(FIELD_NAMES[field])?.focus();
        };
        const title = name.trim();
        const score = scoreText.trim();
        const maxScore = Number(maxScoreText);
        if (!selectedCategory) {
            refuse(null, "This subject's grading rule has no criteria to add tasks to.");
            return;
        }
        if (!title) {
            refuse("name", NO_NAME);
            return;
        }
        if (!maxScoreText || !Number.isInteger(maxScore) || maxScore <= 0) {
            refuse("maxScore", NO_MAX_SCORE);
            return;
        }
        if (!validateScore(score, maxScore).ok) {
            refuse("score", `Enter a score between 0 and ${maxScore}.`);
            return;
        }

        setError(null);
        const addsAnother = event.nativeEvent.submitter?.value === "another";
        setAnother(addsAnother);
        const criterionKey = selectedCategory;
        const result = await taskSave.run({ term: termKey, criterionKey, title, maxScore });
        if (result.ok) {
            clear();
            onAdded(criterionKey, result.data, { score, another: addsAnother });
            if (addsAnother) elements.namedItem(FIELD_NAMES.name)?.focus();
            return;
        }
        if (!result.error) return;
        if (result.error.status === 403) onRefused?.();
        const field = API_FIELDS[Object.keys(result.error.fieldErrors)[0]];
        setError(field ?? { field: null, message: result.error.message });
    }

    if (!open) return null;

    const messageOf = (field) => (error?.field === field ? error.message : null);
    const nameError = messageOf("name");
    const maxScoreError = messageOf("maxScore");
    const scoreError = messageOf("score");

    // The same controls in both layouts.
    const categoryProps = {
        value: selectedCategory,
        onChange: (event) => setCategory(event.target.value),
    };
    const options = criteria.map((criterion) => (
        <NativeSelectOption key={criterion.id} value={criterion.id}>
            {criterion.path.join(" › ")}
        </NativeSelectOption>
    ));
    const nameProps = {
        type: "text",
        name: FIELD_NAMES.name,
        value: name,
        "aria-invalid": Boolean(nameError),
        onChange: (event) => {
            setName(event.target.value);
            setError(null);
        },
    };
    const maxScoreProps = {
        type: "text",
        name: FIELD_NAMES.maxScore,
        inputMode: "numeric",
        pattern: "[0-9]*",
        value: maxScoreText,
        "aria-invalid": Boolean(maxScoreError),
        onChange: (event) => {
            const { value } = event.target;
            if (/^\d*$/.test(value)) {
                setMaxScoreText(value);
                setError(null);
            }
        },
    };
    const scoreProps = {
        type: "text",
        name: FIELD_NAMES.score,
        inputMode: "numeric",
        value: scoreText,
        "aria-invalid": Boolean(scoreError),
        onChange: (event) => {
            setScoreText(event.target.value);
            setError(null);
        },
    };
    // Anything that isn't about one field: no criteria, or the API's message.
    const otherError = error?.field === null && (
        <FieldError className="basis-full">{error.message}</FieldError>
    );
    const savesOne = taskSave.pending && !another;
    const savesAnother = taskSave.pending && another;
    const slowNotice = (
        <ServerStartingNotice show={taskSave.isSlow} className="m-0 basis-full empty:hidden" />
    );
    function handleCancel() {
        clear();
        onCancel();
    }

    if (isSimple) {
        return (
            <form
                ref={formRef}
                aria-label="Add my own task"
                className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-card"
                onSubmit={handleSubmit}
                noValidate
            >
                {criteria.length > 1 && (
                    <Field>
                        <FieldLabel htmlFor={`${id}-category`}>What kind of task is it?</FieldLabel>
                        <NativeSelect
                            id={`${id}-category`}
                            {...categoryProps}
                            className="w-full bg-card"
                        >
                            {options}
                        </NativeSelect>
                    </Field>
                )}
                <Field data-invalid={Boolean(nameError)}>
                    <FieldLabel htmlFor={`${id}-name`}>What is it called?</FieldLabel>
                    <Input
                        id={`${id}-name`}
                        {...nameProps}
                        aria-describedby={nameError ? `${id}-name-error` : undefined}
                    />
                    {nameError && <FieldError id={`${id}-name-error`}>{nameError}</FieldError>}
                </Field>
                <Field data-invalid={Boolean(maxScoreError)}>
                    <FieldLabel htmlFor={`${id}-max`}>What is the highest score?</FieldLabel>
                    <Input
                        id={`${id}-max`}
                        {...maxScoreProps}
                        aria-describedby={maxScoreError ? `${id}-max-error` : undefined}
                    />
                    {maxScoreError && (
                        <FieldError id={`${id}-max-error`}>{maxScoreError}</FieldError>
                    )}
                </Field>
                <Field data-invalid={Boolean(scoreError)}>
                    <FieldLabel htmlFor={`${id}-score`}>What is your score? (optional)</FieldLabel>
                    <Input
                        id={`${id}-score`}
                        {...scoreProps}
                        aria-describedby={scoreError ? `${id}-score-error` : undefined}
                    />
                    {scoreError && <FieldError id={`${id}-score-error`}>{scoreError}</FieldError>}
                </Field>
                {otherError}
                {slowNotice}
                <div className="flex flex-wrap gap-3">
                    <Button type="submit" disabled={taskSave.pending}>
                        {savesOne ? (
                            <Spinner data-icon="inline-start" aria-hidden="true" />
                        ) : (
                            <CheckIcon data-icon="inline-start" aria-hidden="true" />
                        )}
                        {savesOne ? "Saving…" : "Save"}
                    </Button>
                    <Button
                        type="submit"
                        value="another"
                        variant="outline"
                        disabled={taskSave.pending}
                    >
                        {savesAnother ? (
                            <Spinner data-icon="inline-start" aria-hidden="true" />
                        ) : (
                            <PlusIcon data-icon="inline-start" aria-hidden="true" />
                        )}
                        {savesAnother ? "Saving…" : "Save and add another"}
                    </Button>
                    <Button type="button" variant="outline" onClick={handleCancel}>
                        <XIcon data-icon="inline-start" aria-hidden="true" />
                        Cancel
                    </Button>
                </div>
            </form>
        );
    }

    return (
        <form
            ref={formRef}
            className="flex flex-wrap items-start gap-2 border-t border-border bg-muted px-(--card-spacing) py-4"
            onSubmit={handleSubmit}
            noValidate
        >
            <NativeSelect
                {...categoryProps}
                aria-label="Sandbox task category"
                className="max-w-full bg-card"
            >
                {options}
            </NativeSelect>
            <Field data-invalid={Boolean(nameError)} className="min-w-45 flex-1 gap-1">
                <Input
                    {...nameProps}
                    placeholder="Task name"
                    aria-label="Sandbox task name"
                    className="bg-card"
                />
                {nameError && <FieldError>{nameError}</FieldError>}
            </Field>
            <Field data-invalid={Boolean(maxScoreError)} className="w-32 gap-1">
                <Input
                    {...maxScoreProps}
                    placeholder="Max score"
                    aria-label="Maximum score"
                    className="bg-card"
                />
                {maxScoreError && <FieldError>{maxScoreError}</FieldError>}
            </Field>
            <Field data-invalid={Boolean(scoreError)} className="w-32 gap-1">
                <Input
                    {...scoreProps}
                    placeholder="Your score"
                    aria-label="Your score (optional)"
                    className="bg-card"
                />
                {scoreError && <FieldError>{scoreError}</FieldError>}
            </Field>
            <Button type="submit" disabled={taskSave.pending}>
                {savesOne && <Spinner data-icon="inline-start" aria-hidden="true" />}
                {savesOne ? "Saving…" : "Save"}
            </Button>
            <Button
                type="submit"
                value="another"
                variant="outline"
                className="bg-card"
                disabled={taskSave.pending}
            >
                {savesAnother && <Spinner data-icon="inline-start" aria-hidden="true" />}
                {savesAnother ? "Saving…" : "Save and add another"}
            </Button>
            <Button type="button" variant="outline" className="bg-card" onClick={handleCancel}>
                Cancel
            </Button>
            {otherError}
            {slowNotice}
        </form>
    );
}
