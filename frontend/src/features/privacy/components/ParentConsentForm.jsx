// A parent or guardian agrees to the Privacy Notice for their student (F31,
// T-JM-128): who they are, the box, and both answers.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useApiAction } from "@/hooks/useApiAction";
import { TICK_THE_BOX } from "@/lib/consent";
import { agreeAsParent } from "@/services/consent";
import { SubmitRow } from "./SubmitRow";

const FIELDS = [
    {
        name: "name",
        label: "Your full name",
        autoComplete: "name",
        maxLength: 100,
    },
    {
        name: "relationship",
        label: "Your relationship to the student",
        placeholder: "e.g. Mother, Guardian",
        autoComplete: "off",
        maxLength: 50,
    },
];

const REQUIRED = { name: "Full name is required.", relationship: "Relationship is required." };

// token: the link's. onAgreed(), onLinkOver(): what came of it. onRefuse(): "I don't
// agree" was pressed.
export function ParentConsentForm({ token, onAgreed, onLinkOver, onRefuse }) {
    const [values, setValues] = useState({ name: "", relationship: "", accepted: false });
    const [errors, setErrors] = useState({});
    const agree = useApiAction(agreeAsParent);

    const change = (name, value) => {
        setValues((previous) => ({ ...previous, [name]: value }));
        setErrors((previous) => ({ ...previous, [name]: undefined }));
    };

    function show(found) {
        setErrors(found);
        document.getElementById(Object.keys(found)[0])?.focus();
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (agree.pending) return;
        const answer = {
            name: values.name.trim(),
            relationship: values.relationship.trim(),
            accepted: values.accepted,
        };
        const found = {
            ...(!answer.name && { name: REQUIRED.name }),
            ...(!answer.relationship && { relationship: REQUIRED.relationship }),
            ...(!answer.accepted && { accepted: TICK_THE_BOX }),
        };
        if (Object.keys(found).length) return show(found);

        const { ok, error } = await agree.run({ token, ...answer });
        if (ok) onAgreed();
        else if (error?.fieldErrors.token) onLinkOver();
        else if (error) show(error.fieldErrors);
    }

    const hasFieldErrors = Object.keys(agree.error?.fieldErrors ?? {}).length > 0;

    return (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <FieldGroup className="gap-4">
                {FIELDS.map(({ name, label, ...input }) => (
                    <Field key={name} data-invalid={Boolean(errors[name])} className="gap-1.5">
                        <FieldLabel htmlFor={name}>{label}</FieldLabel>
                        <Input
                            id={name}
                            name={name}
                            value={values[name]}
                            onChange={(event) => change(name, event.target.value)}
                            aria-invalid={Boolean(errors[name])}
                            aria-describedby={errors[name] ? `${name}-error` : undefined}
                            {...input}
                        />
                        {errors[name] && (
                            <FieldError id={`${name}-error`}>{errors[name]}</FieldError>
                        )}
                    </Field>
                ))}
                <div className="flex flex-col gap-1.5">
                    <Field
                        orientation="horizontal"
                        data-invalid={Boolean(errors.accepted)}
                        className="items-start gap-2.5"
                    >
                        <Checkbox
                            id="accepted"
                            checked={values.accepted}
                            onCheckedChange={(accepted) => change("accepted", accepted)}
                            aria-invalid={Boolean(errors.accepted)}
                            aria-describedby={errors.accepted ? "accepted-error" : undefined}
                            className="mt-0.5 tap:mt-3"
                        />
                        <FieldLabel
                            htmlFor="accepted"
                            className="block font-normal text-foreground tap:py-2.5"
                        >
                            I am this student&apos;s parent or legal guardian, and I agree to the
                            Privacy Notice for them.
                        </FieldLabel>
                    </Field>
                    {errors.accepted && (
                        <FieldError id="accepted-error">{errors.accepted}</FieldError>
                    )}
                </div>
            </FieldGroup>
            <SubmitRow
                save={agree}
                error={hasFieldErrors ? "" : agree.error?.message}
                label="I agree"
                pendingLabel="Saving…"
            >
                <Button type="button" variant="outline" disabled={agree.pending} onClick={onRefuse}>
                    I don&apos;t agree
                </Button>
            </SubmitRow>
        </form>
    );
}
