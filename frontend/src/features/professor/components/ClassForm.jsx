// A professor's class form (spec/roles/professor.md §2, T-JM-65): subject code
// and name, section, semester, academic year, units and one of the
// professor's own rules. New class and Class settings both use it. The
// browser checks the fields first with the API's words; the API's messages
// then show under the fields. It can't be sent twice.
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { SEMESTER_KEYS, getSemesterName } from "@/services/semesters";
import { validateClassFields } from "@/features/professor/lib/classes";

// The class's fields as the form starts: a loaded class, or a new one's.
function startingValues(initial, semester, rules) {
    return {
        subjectCode: initial?.subjectCode ?? "",
        subjectName: initial?.subjectName ?? "",
        programSection: initial?.programSection ?? "",
        semester: initial?.semester ?? semester?.semester ?? "first",
        academicYear: initial?.academicYear ?? semester?.academicYear ?? "",
        units: String(initial?.units ?? 3),
        computationRuleId: initial?.rule?.id ?? rules[0]?.id ?? "",
    };
}

// initial: the class being edited, or null for a new one. semester: the
// semester a new class starts in. rules: the professor's own rules.
// onSave(fields): the write, returning useApiAction's result. onCancel():
// optional. submitLabel, busyLabel: the button's words. ruleLock: why the rule
// can't be changed, or null (a finalized term's grade depends on it, T-JM-211).
export function ClassForm({
    initial = null,
    semester,
    rules,
    onSave,
    onCancel,
    pending,
    isSlow,
    submitLabel,
    busyLabel,
    ruleLock = null,
}) {
    const id = useId();
    const [values, setValues] = useState(() => startingValues(initial, semester, rules));
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState("");

    function change(name, value) {
        setValues((current) => ({ ...current, [name]: value }));
        setErrors((current) => ({ ...current, [name]: undefined }));
        setFormError("");
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (pending) return;
        const form = event.currentTarget;
        const check = validateClassFields({
            ...values,
            computationRuleId: Number(ruleId) || "",
        });
        setErrors(check.errors);
        if (!check.ok) {
            form.elements.namedItem(Object.keys(check.errors)[0])?.focus();
            return;
        }
        const result = await onSave(check.fields);
        if (result?.ok || !result?.error) return;
        const fieldErrors = result.error.fieldErrors ?? {};
        if (Object.keys(fieldErrors).length) {
            setErrors(fieldErrors);
            form.elements.namedItem(Object.keys(fieldErrors)[0])?.focus();
        } else {
            setFormError(result.error.message);
        }
    }

    // A rule chosen before the lock arrived isn't sent or shown.
    const ruleId = ruleLock ? initial.rule?.id : values.computationRuleId;

    const text = (name, label, props = {}) => (
        <Field data-invalid={Boolean(errors[name])}>
            <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
            <Input
                id={`${id}-${name}`}
                name={name}
                value={values[name]}
                aria-invalid={Boolean(errors[name])}
                aria-describedby={errors[name] ? `${id}-${name}-error` : undefined}
                onChange={(event) => change(name, event.target.value)}
                {...props}
            />
            {errors[name] && <FieldError id={`${id}-${name}-error`}>{errors[name]}</FieldError>}
        </Field>
    );

    return (
        <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
            <FieldGroup className="grid gap-5 sm:grid-cols-2">
                {text("subjectCode", "Subject code", { autoComplete: "off" })}
                {text("subjectName", "Subject name", { autoComplete: "off" })}
                {text("programSection", "Section", { placeholder: "BSIT-2A", autoComplete: "off" })}
                <Field data-invalid={Boolean(errors.semester)}>
                    <FieldLabel htmlFor={`${id}-semester`}>Semester</FieldLabel>
                    <NativeSelect
                        id={`${id}-semester`}
                        name="semester"
                        value={values.semester}
                        onChange={(event) => change("semester", event.target.value)}
                    >
                        {SEMESTER_KEYS.map((key) => (
                            <NativeSelectOption key={key} value={key}>
                                {getSemesterName(key)}
                            </NativeSelectOption>
                        ))}
                    </NativeSelect>
                    {errors.semester && <FieldError>{errors.semester}</FieldError>}
                </Field>
                {text("academicYear", "Academic year", { placeholder: "2026-2027" })}
                {text("units", "Units", { inputMode: "numeric" })}
                <Field data-invalid={Boolean(errors.computationRuleId)} className="sm:col-span-2">
                    <FieldLabel htmlFor={`${id}-rule`}>Grading rule</FieldLabel>
                    {rules.length ? (
                        <NativeSelect
                            id={`${id}-rule`}
                            name="computationRuleId"
                            value={ruleId}
                            disabled={Boolean(ruleLock)}
                            aria-describedby={ruleLock ? `${id}-rule-lock` : undefined}
                            onChange={(event) => change("computationRuleId", event.target.value)}
                        >
                            {rules.map((rule) => (
                                <NativeSelectOption key={rule.id} value={rule.id}>
                                    {rule.ruleName}
                                </NativeSelectOption>
                            ))}
                        </NativeSelect>
                    ) : (
                        <p className="m-0 type-small text-muted-foreground">
                            You have no rules of your own yet.{" "}
                            <Link to="/professor/rules" className="font-semibold text-primary">
                                Make one on Grade Rules
                            </Link>
                            , or duplicate a template there.
                        </p>
                    )}
                    <FieldDescription id={ruleLock ? `${id}-rule-lock` : undefined}>
                        {ruleLock ??
                            "One of your own rules. Students in the class can read it but not change it."}
                    </FieldDescription>
                    {errors.computationRuleId && (
                        <FieldError>{errors.computationRuleId}</FieldError>
                    )}
                </Field>
            </FieldGroup>
            <ServerStartingNotice show={isSlow} className="m-0" />
            {formError && (
                <Alert variant="destructive" aria-live="assertive">
                    <AlertDescription className="text-destructive">{formError}</AlertDescription>
                </Alert>
            )}
            <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={pending}>
                    {pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {pending ? busyLabel : submitLabel}
                </Button>
                {onCancel && (
                    <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
                        Cancel
                    </Button>
                )}
            </div>
        </form>
    );
}
