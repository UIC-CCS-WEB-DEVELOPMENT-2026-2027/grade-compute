// "I don't have a code" (F29): a subject the student adds themselves. Only the
// shared template rules are listed, so a younger student doesn't start on a
// rule made for another school (useAddSubjectForm's templatesOnly).
import { PlusIcon, XIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { useAddSubjectForm } from "@/features/subjects/hooks/useAddSubjectForm";

const TEXT_FIELDS = [
    { name: "subjectName", label: "Subject name", placeholder: "e.g. Science" },
    { name: "subjectCode", label: "Subject code", placeholder: "e.g. SCI7" },
    { name: "professorName", label: "Teacher", placeholder: "e.g. Ana Lim" },
    { name: "section", label: "Section" },
];

export function SimpleAddByHand({ enrolments, initialSection, onAdded, onCancel }) {
    const {
        fields,
        rulesRead,
        rules,
        computationRuleId,
        chooseRule,
        fieldErrors,
        formError,
        submit,
        handleSubmit,
    } = useAddSubjectForm({ enrolments, initialSection, templatesOnly: true, onAdded });
    const ruleError = fieldErrors.computationRuleId;

    return (
        <form
            className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 shadow-card md:p-6"
            onSubmit={handleSubmit}
            aria-labelledby="add-by-hand-title"
            noValidate
        >
            <h2 id="add-by-hand-title" className="m-0 type-section-title text-foreground">
                Tell us about your subject
            </h2>
            <FieldGroup className="grid items-start gap-4 md:grid-cols-2">
                {TEXT_FIELDS.map(({ name, label, placeholder }) => {
                    const error = fieldErrors[name];
                    return (
                        <Field key={name} data-invalid={Boolean(error)} className="gap-2">
                            <FieldLabel htmlFor={name} className="type-body text-foreground">
                                {label}
                            </FieldLabel>
                            <Input
                                id={name}
                                name={name}
                                autoComplete="off"
                                placeholder={placeholder}
                                value={fields[name].value}
                                aria-invalid={Boolean(error)}
                                aria-describedby={error ? `${name}-error` : undefined}
                                onChange={(event) => fields[name].set(event.target.value)}
                            />
                            {error && <FieldError id={`${name}-error`}>{error}</FieldError>}
                        </Field>
                    );
                })}
                <Field data-invalid={Boolean(ruleError)} className="gap-2 md:col-span-2">
                    <FieldLabel htmlFor="computationRuleId" className="type-body text-foreground">
                        How is it graded?
                    </FieldLabel>
                    {rulesRead.isLoading ? (
                        <Skeleton className="h-control w-full" />
                    ) : rulesRead.error ? (
                        <div className="flex flex-wrap items-center gap-3">
                            <FieldError>The grading rules couldn&apos;t be loaded.</FieldError>
                            <Button type="button" variant="outline" onClick={rulesRead.reload}>
                                Try again
                            </Button>
                        </div>
                    ) : (
                        <NativeSelect
                            id="computationRuleId"
                            name="computationRuleId"
                            value={String(computationRuleId)}
                            aria-invalid={Boolean(ruleError)}
                            aria-describedby={
                                ruleError ? "grading-error grading-hint" : "grading-hint"
                            }
                            onChange={(event) => chooseRule(Number(event.target.value) || "")}
                            className="w-full"
                        >
                            {!computationRuleId && (
                                <NativeSelectOption value="">Choose one</NativeSelectOption>
                            )}
                            {rules.map((rule) => (
                                <NativeSelectOption key={rule.id} value={rule.id}>
                                    {rule.ruleName}
                                </NativeSelectOption>
                            ))}
                        </NativeSelect>
                    )}
                    {ruleError && <FieldError id="grading-error">{ruleError}</FieldError>}
                    <FieldDescription id="grading-hint">
                        Not sure? Ask your teacher for a class code.
                    </FieldDescription>
                </Field>
            </FieldGroup>
            <ServerStartingNotice show={submit.isSlow} className="m-0 empty:-mt-5" />
            {formError && (
                <Alert variant="destructive" aria-live="assertive">
                    <AlertDescription className="text-destructive">{formError}</AlertDescription>
                </Alert>
            )}
            <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={submit.pending || rulesRead.isLoading}>
                    {submit.pending ? (
                        <Spinner data-icon="inline-start" aria-hidden="true" />
                    ) : (
                        <PlusIcon data-icon="inline-start" aria-hidden="true" />
                    )}
                    {submit.pending ? "Adding…" : "Add my subject"}
                </Button>
                <Button type="button" variant="outline" onClick={onCancel}>
                    <XIcon data-icon="inline-start" aria-hidden="true" />
                    Cancel
                </Button>
            </div>
        </form>
    );
}
