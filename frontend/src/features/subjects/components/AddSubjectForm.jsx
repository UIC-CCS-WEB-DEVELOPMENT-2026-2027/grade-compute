// The "New subject" form. It adds the subject through the API itself
// (useAddSubjectForm), so any page can show it (Dashboard and My Subjects
// use it through EnrolledSubjectsTable). The API's messages show under the
// fields, and the form can't be sent twice.
import { useEffect, useRef } from "react";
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
import { useAddSubjectForm } from "../hooks/useAddSubjectForm";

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

    const {
        fields,
        rulesRead,
        rules,
        computationRuleId,
        selectedRule,
        chooseRule,
        fieldErrors,
        formError,
        submit,
        handleSubmit,
    } = useAddSubjectForm({ enrolments, initialSection, onAdded });

    const textField = (name, label, errorId, placeholder) => (
        <Field data-invalid={Boolean(fieldErrors[name])} className="gap-1.5">
            <FieldLabel htmlFor={name} className="font-normal text-muted-foreground">
                {label}
            </FieldLabel>
            <Input
                id={name}
                name={name}
                value={fields[name].value}
                aria-invalid={Boolean(fieldErrors[name])}
                aria-describedby={fieldErrors[name] ? errorId : undefined}
                onChange={(event) => fields[name].set(event.target.value)}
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
                <h2 className="m-0 type-card-title text-foreground">New subject</h2>
                <p className="mt-1 type-small text-muted-foreground">
                    You can add your scores and plan your grade right away. If your professor gives
                    you a class code later, join the class and link this subject to it.
                </p>
            </div>
            <FieldGroup className="grid grid-cols-2 items-start gap-3.5 max-sm:grid-cols-1">
                {textField("subjectCode", "Subject code", "subject-code-error", "e.g. IT102")}
                {textField(
                    "subjectName",
                    "Subject name",
                    "subject-name-error",
                    "e.g. Data Structures",
                )}
                {textField(
                    "professorName",
                    "Professor",
                    "professor-name-error",
                    "e.g. Prof. Maria Santos",
                )}
                {textField("section", "Program / section", "section-error")}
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
                                    : selectedRule && "computation-rule-formula"
                            }
                            onChange={(event) => chooseRule(Number(event.target.value))}
                            className="w-full bg-card"
                        >
                            {!computationRuleId && (
                                <NativeSelectOption value="">Choose a rule</NativeSelectOption>
                            )}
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
