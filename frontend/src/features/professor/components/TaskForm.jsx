// A class task's title, optional description and maximum score
// (spec/roles/professor.md §5, T-JM-67), for Add task and Edit. The browser
// checks them first with the API's words; the API's messages then show under
// the fields.
import { useId, useState } from "react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

const MAX_MESSAGE = "Please enter a whole-number maximum score greater than zero.";

function check(values) {
    const errors = {};
    const title = values.title.trim();
    if (!title) errors.title = "Please enter a task name.";
    else if (title.length > 100) errors.title = "Use 100 characters or fewer.";
    if (values.description.trim().length > 255) errors.description = "Use 255 characters or fewer.";
    const max = values.maxScore.trim();
    if (!/^\d+$/.test(max) || Number(max) < 1 || Number(max) > 100000)
        errors.maxScore = MAX_MESSAGE;
    return errors;
}

// initial: the task being edited, or null. onSave(fields): the write,
// returning useApiAction's result. onCancel(). submitLabel, busyLabel.
export function TaskForm({
    initial = null,
    onSave,
    onCancel,
    pending,
    isSlow,
    submitLabel,
    busyLabel,
}) {
    const id = useId();
    const [values, setValues] = useState({
        title: initial?.title ?? "",
        description: initial?.description ?? "",
        maxScore: initial ? String(initial.maxScore) : "",
    });
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();
        if (pending) return;
        const form = event.currentTarget;
        const found = check(values);
        setErrors(found);
        setFormError("");
        if (Object.keys(found).length) {
            form.elements.namedItem(Object.keys(found)[0])?.focus();
            return;
        }
        const result = await onSave({
            title: values.title.trim(),
            description: values.description.trim() || null,
            maxScore: Number(values.maxScore.trim()),
        });
        if (result?.ok || !result?.error) return;
        const fieldErrors = result.error.fieldErrors ?? {};
        if (Object.keys(fieldErrors).length) setErrors(fieldErrors);
        else setFormError(result.error.message);
    }

    const field = (name, label, props = {}) => (
        <Field data-invalid={Boolean(errors[name])}>
            <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
            <Input
                id={`${id}-${name}`}
                name={name}
                value={values[name]}
                aria-invalid={Boolean(errors[name])}
                onChange={(event) => {
                    const { value } = event.target;
                    setValues((current) => ({ ...current, [name]: value }));
                    setErrors((current) => ({ ...current, [name]: undefined }));
                }}
                {...props}
            />
            {errors[name] && <FieldError>{errors[name]}</FieldError>}
        </Field>
    );

    return (
        <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <FieldGroup className="grid gap-4 sm:grid-cols-3">
                {field("title", "Task name", { autoComplete: "off" })}
                {field("description", "Description (optional)", { autoComplete: "off" })}
                {field("maxScore", "Maximum score", { inputMode: "numeric" })}
            </FieldGroup>
            <ServerStartingNotice show={isSlow} className="m-0" />
            {formError && (
                <Alert variant="destructive">
                    <AlertDescription className="text-destructive">{formError}</AlertDescription>
                </Alert>
            )}
            <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={pending}>
                    {pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {pending ? busyLabel : submitLabel}
                </Button>
                <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
                    Cancel
                </Button>
            </div>
        </form>
    );
}
