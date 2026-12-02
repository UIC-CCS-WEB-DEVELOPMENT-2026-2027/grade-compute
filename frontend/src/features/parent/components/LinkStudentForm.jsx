// "Link a student" on the parent's landing page (spec/roles/parent.md §2,
// T-JM-76). It asks only for the fields of the parent's A/B variant, checks
// them in the browser with the API's own messages, and says what happens
// next once the request is sent. Variant C's answer is the same whether or
// not a student matches.
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import {
    LINK_VARIANTS,
    checkLinkRequest,
    linkRequestValues,
} from "@/features/parent/lib/linkRequest";
import { useApiAction } from "@/hooks/useApiAction";
import { requestParentLink } from "@/services/parent";

const emptyValues = (variant) =>
    Object.fromEntries(LINK_VARIANTS[variant].fields.map(({ name }) => [name, ""]));

// variant: the parent's variant (code, details or name_number).
export function LinkStudentForm({ variant }) {
    const { line, fields, sent } = LINK_VARIANTS[variant];
    const [values, setValues] = useState(() => emptyValues(variant));
    const [fieldErrors, setFieldErrors] = useState({});
    const [status, setStatus] = useState("");
    const send = useApiAction(requestParentLink);

    async function handleSubmit(event) {
        event.preventDefault();
        if (send.pending) return;
        const form = event.currentTarget;
        setStatus("");
        const request = linkRequestValues(variant, values);
        const errors = checkLinkRequest(variant, request);
        setFieldErrors(errors);
        if (Object.keys(errors).length > 0) {
            form.elements.namedItem(Object.keys(errors)[0])?.focus();
            return;
        }
        const result = await send.run(request);
        if (result.ok) {
            setValues(emptyValues(variant));
            setStatus(sent);
            return;
        }
        const apiErrors = { ...result.error?.fieldErrors };
        delete apiErrors.details;
        if (Object.keys(apiErrors).length > 0) {
            setFieldErrors(apiErrors);
            form.elements.namedItem(Object.keys(apiErrors)[0])?.focus();
        }
    }

    function change(name, value) {
        setValues((current) => ({ ...current, [name]: value }));
        setFieldErrors((current) => ({ ...current, [name]: "" }));
        setStatus("");
        send.clearError();
    }

    // A refusal that isn't about one field: B's details that don't match, a
    // request that already exists (409), or too many tries (429).
    let formError = "";
    if (send.error) {
        const fieldMessages = send.error.fieldErrors;
        if (fieldMessages.details) formError = fieldMessages.details;
        else if (Object.keys(fieldMessages).length === 0) {
            formError =
                send.error.status === 409
                    ? (send.error.apiMessage ?? send.error.message)
                    : send.error.message;
        }
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <h2 className="m-0 type-card-title">Link a student</h2>
                </CardTitle>
                <CardDescription>{line}</CardDescription>
            </CardHeader>
            <CardContent>
                <form
                    className="flex flex-col gap-4"
                    onSubmit={handleSubmit}
                    noValidate
                    aria-label="Link a student"
                >
                    <FieldGroup className="grid gap-4 md:grid-cols-2">
                        {fields.map(({ name, label, type = "text", placeholder }) => {
                            const id = `link-${name}`;
                            const error = fieldErrors[name];
                            return (
                                <Field key={name} data-invalid={Boolean(error)} className="gap-2">
                                    <FieldLabel htmlFor={id} className="text-foreground">
                                        {label}
                                    </FieldLabel>
                                    <Input
                                        id={id}
                                        name={name}
                                        type={type}
                                        autoComplete="off"
                                        placeholder={placeholder}
                                        value={values[name]}
                                        aria-invalid={Boolean(error)}
                                        aria-describedby={error ? `${id}-error` : undefined}
                                        onChange={(event) => change(name, event.target.value)}
                                    />
                                    {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
                                </Field>
                            );
                        })}
                    </FieldGroup>
                    <ServerStartingNotice show={send.isSlow} className="m-0" />
                    {formError && (
                        <Alert variant="destructive" aria-live="assertive">
                            <AlertDescription className="text-destructive">
                                {formError}
                            </AlertDescription>
                        </Alert>
                    )}
                    <p role="status" className="m-0 type-small font-semibold text-foreground">
                        {status}
                    </p>
                    <div>
                        <Button type="submit" disabled={send.pending}>
                            {send.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {send.pending ? "Sending…" : "Send request"}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}
