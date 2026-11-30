// The "New Subject Request" form. It adds the subject through the API itself
// (POST /api/enrolments), so any page can show it (Dashboard and My Subjects
// use it through EnrolledSubjectsTable). The API's messages show under the
// fields, and the form can't be sent twice.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { cn } from "@/lib/utils";
import { getRuleFormulaText } from "@/lib/rules";
import { getInitialRuleId } from "@/lib/subjects";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { addSubject } from "@/services/enrolments";
import { fetchRules } from "@/services/rules";

const FIELD_LABELS = {
    subjectCode: "subject code",
    subjectName: "subject name",
    professorName: "professor",
    section: "program / section",
};

// The API's field names and the form's.
const FORM_FIELDS = { programSection: "section" };

function missingFieldMessage(field) {
    return field === "computationRuleId"
        ? "Please choose a grading rule."
        : `Please enter your ${FIELD_LABELS[field]}.`;
}

// enrolments: the student's current ones, for the rule the form starts on.
// initialSection: prefilled program / section (usually the student's own).
// onAdded(enrolment): called after the subject is saved.
// onCancel(): called when the student closes the form.
// focusRequest: when it is set (not 0) or changes, focus moves to the first
// field, for a form opened from elsewhere on the page (T-JM-20).
export function AddSubjectForm({
    enrolments,
    initialSection = "",
    onCancel,
    onAdded,
    focusRequest = 0,
}) {
    const formRef = useRef(null);
    useEffect(() => {
        if (!focusRequest) return;
        // The form's top first, so its heading shows, then the first field.
        formRef.current?.scrollIntoView?.({ block: "start" });
        formRef.current?.elements.namedItem("subjectCode")?.focus({ preventScroll: true });
    }, [focusRequest]);

    // Rules are read when the form opens. The form starts on the rule of the
    // student's most recently added subject (see getInitialRuleId).
    const rulesRead = useApiData(["rules"], (signal) => fetchRules({ signal }), { live: false });
    const rules = rulesRead.data ?? [];
    const [subjectCode, setSubjectCode] = useState("");
    const [subjectName, setSubjectName] = useState("");
    const [professorName, setProfessorName] = useState("");
    // The student's own section once their profile has loaded, until they type.
    const [typedSection, setSection] = useState(null);
    const section = typedSection ?? initialSection;
    const [chosenRuleId, setComputationRuleId] = useState(null);
    const computationRuleId = chosenRuleId ?? getInitialRuleId(enrolments, rules) ?? "";
    const [fieldErrors, setFieldErrors] = useState({});
    const [formError, setFormError] = useState("");
    const submit = useApiAction(addSubject);

    const selectedRule = rules.find((rule) => rule.id === computationRuleId);

    async function handleSubmit(event) {
        event.preventDefault();
        if (submit.pending) return;
        const form = event.currentTarget;
        setFormError("");

        const values = {
            subjectCode: subjectCode.trim().toUpperCase(),
            subjectName: subjectName.trim(),
            professorName: professorName.trim(),
            section: section.trim(),
            computationRuleId,
        };
        const missingFields = Object.entries(values).filter(([, value]) => !value);

        if (missingFields.length > 0) {
            const errors = Object.fromEntries(
                missingFields.map(([field]) => [field, missingFieldMessage(field)]),
            );
            setFieldErrors(errors);
            form.elements.namedItem(missingFields[0][0])?.focus();
            return;
        }

        setFieldErrors({});
        const result = await submit.run({
            subjectCode: values.subjectCode,
            subjectName: values.subjectName,
            professorName: values.professorName,
            programSection: values.section,
            computationRuleId: values.computationRuleId,
        });
        if (result.ok) {
            onAdded?.(result.data);
            return;
        }
        if (!result.error) return;
        const errors = Object.fromEntries(
            Object.entries(result.error.fieldErrors).map(([field, message]) => [
                FORM_FIELDS[field] ?? field,
                message,
            ]),
        );
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            form.elements.namedItem(Object.keys(errors)[0])?.focus();
        } else {
            setFormError(result.error.message);
        }
    }

    function updateField(field, value, setter) {
        setter(value);
        setFieldErrors((errors) => ({ ...errors, [field]: "" }));
        setFormError("");
    }

    const textField = (name, label, value, setValue, errorId, placeholder) => (
        <Field data-invalid={Boolean(fieldErrors[name])} className="gap-1.5">
            <FieldLabel htmlFor={name} className="font-normal text-muted-foreground">
                {label}
            </FieldLabel>
            <Input
                id={name}
                name={name}
                value={value}
                aria-invalid={Boolean(fieldErrors[name])}
                aria-describedby={fieldErrors[name] ? errorId : undefined}
                onChange={(event) => updateField(name, event.target.value, setValue)}
                placeholder={placeholder}
                className="bg-card"
            />
            {fieldErrors[name] && <FieldError id={errorId}>{fieldErrors[name]}</FieldError>}
        </Field>
    );

    return (
        <form
            ref={formRef}
            className="flex flex-col gap-4 rounded-xl border border-border bg-muted p-5"
            onSubmit={handleSubmit}
            noValidate
        >
            <div>
                <h2 className="m-0 type-card-title text-foreground">New Subject Request</h2>
                <p className="mt-1 type-small text-muted-foreground">
                    You can view all three terms and add private sandbox entries while your request
                    awaits verification.
                </p>
            </div>
            <FieldGroup className="grid grid-cols-2 items-start gap-3.5 max-sm:grid-cols-1">
                {textField(
                    "subjectCode",
                    "Subject code",
                    subjectCode,
                    setSubjectCode,
                    "subject-code-error",
                    "e.g. IT102",
                )}
                {textField(
                    "subjectName",
                    "Subject name",
                    subjectName,
                    setSubjectName,
                    "subject-name-error",
                    "e.g. Data Structures",
                )}
                {textField(
                    "professorName",
                    "Professor",
                    professorName,
                    setProfessorName,
                    "professor-name-error",
                    "e.g. Prof. Maria Santos",
                )}
                {textField("section", "Program / section", section, setSection, "section-error")}
                <Field data-invalid={Boolean(fieldErrors.computationRuleId)} className="gap-1.5">
                    <FieldLabel
                        htmlFor="computationRuleId"
                        className="font-normal text-muted-foreground"
                    >
                        Grading rule
                    </FieldLabel>
                    {rulesRead.isLoading ? (
                        <Skeleton className="h-control w-full" />
                    ) : rulesRead.error ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <FieldError id="computation-rule-error">
                                The grading rules couldn&apos;t be loaded.
                            </FieldError>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={rulesRead.reload}
                            >
                                Try again
                            </Button>
                        </div>
                    ) : rules.length > 0 ? (
                        <NativeSelect
                            id="computationRuleId"
                            name="computationRuleId"
                            value={String(computationRuleId)}
                            aria-invalid={Boolean(fieldErrors.computationRuleId)}
                            aria-describedby={
                                fieldErrors.computationRuleId
                                    ? "computation-rule-error"
                                    : "computation-rule-formula"
                            }
                            onChange={(event) =>
                                updateField(
                                    "computationRuleId",
                                    Number(event.target.value),
                                    setComputationRuleId,
                                )
                            }
                            className="w-full bg-card"
                        >
                            {rules.map((rule) => (
                                <NativeSelectOption key={rule.id} value={rule.id}>
                                    {rule.ruleName}
                                </NativeSelectOption>
                            ))}
                        </NativeSelect>
                    ) : (
                        <FieldError id="computation-rule-error">
                            No grading rules yet. Create one first.
                        </FieldError>
                    )}
                    {selectedRule && !fieldErrors.computationRuleId && (
                        <span
                            className="type-small text-muted-foreground tabular-nums"
                            id="computation-rule-formula"
                        >
                            {getRuleFormulaText(selectedRule)}
                        </span>
                    )}
                    {fieldErrors.computationRuleId && !rulesRead.error && rules.length > 0 && (
                        <FieldError id="computation-rule-error">
                            {fieldErrors.computationRuleId}
                        </FieldError>
                    )}
                    <div>
                        <Link
                            to="/student/rules"
                            className={cn(
                                buttonVariants({ variant: "outline", size: "sm" }),
                                "w-fit border-primary bg-secondary font-normal text-muted-foreground no-underline hover:bg-primary hover:text-primary-foreground",
                            )}
                        >
                            {rules.length > 0
                                ? "View or create grading rules"
                                : "Create a grading rule"}
                        </Link>
                    </div>
                </Field>
            </FieldGroup>
            <ServerStartingNotice show={submit.isSlow} className="m-0" />
            {formError && (
                <Alert variant="destructive" aria-live="assertive">
                    <AlertDescription className="text-destructive">{formError}</AlertDescription>
                </Alert>
            )}
            <div className="flex items-center gap-2">
                {/* No rule to send until the rules have loaded. */}
                <Button type="submit" disabled={submit.pending || rulesRead.isLoading}>
                    {submit.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {submit.pending ? "Adding…" : "Add Subject"}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    className="bg-card text-muted-foreground"
                    onClick={onCancel}
                >
                    Cancel
                </Button>
            </div>
        </form>
    );
}
