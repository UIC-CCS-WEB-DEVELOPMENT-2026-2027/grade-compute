// "Link a student" on the parent's landing page (spec/roles/parent.md §2,
// T-JM-76, T-JM-115). The parent chooses one of two ways and fills in its
// fields, checked in the browser with the API's own messages; then it says
// what happens next. A link code links at once; the student answers a request
// made with the guardian details. A parent who opened a student's link
// (T-JM-195) finds its code filled in, and starts at the relationship. A parent the
// student chose the weekly email for (§8) is told so once they're linked.
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmEmailFirst } from "@/components/ConfirmEmailFirst";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import {
    LINK_METHODS,
    checkLinkRequest,
    linkRequestValues,
} from "@/features/parent/lib/linkRequest";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { forgetLinkCode, getKeptLinkCode } from "@/lib/dom/keptLinkCode";
import { requestParentLink } from "@/services/parent";
import { fetchProfile } from "@/services/profile";

const WEEKLY_EMAIL =
    "We'll email you once a week when there are new scores. You can turn this off in Settings.";

export function LinkStudentForm() {
    const [method, setMethod] = useState("code");
    const { line, fields, button, sent } = LINK_METHODS[method];
    // { field: text }; what was typed stays while the parent changes the way.
    const [values, setValues] = useState(() => ({ code: getKeptLinkCode() }));
    const [fieldErrors, setFieldErrors] = useState({});
    const [status, setStatus] = useState("");
    const send = useApiAction(requestParentLink);
    // Whether the parent has turned the weekly email off, for a student linked earlier.
    const profile = useApiData(["profile"], (signal) => fetchProfile({ signal }));
    const formRef = useRef(null);

    // After RouteChangeFocus, which moves to the page's heading first.
    useEffect(() => {
        if (!getKeptLinkCode()) return;
        const timer = setTimeout(() => {
            formRef.current?.elements.namedItem("relationship")?.focus();
        });
        return () => clearTimeout(timer);
    }, []);

    async function handleSubmit(event) {
        event.preventDefault();
        if (send.pending) return;
        const form = event.currentTarget;
        setStatus("");
        const request = linkRequestValues(method, values);
        const errors = checkLinkRequest(method, request);
        setFieldErrors(errors);
        if (Object.keys(errors).length > 0) {
            form.elements.namedItem(Object.keys(errors)[0])?.focus();
            return;
        }
        const result = await send.run(request);
        if (result.ok) {
            forgetLinkCode();
            setValues({});
            const getsEmails =
                result.data.weeklyEmail && profile.data?.gradeNotifications !== false;
            setStatus(getsEmails ? `${sent} ${WEEKLY_EMAIL}` : sent);
            return;
        }
        const apiErrors = { ...result.error?.fieldErrors };
        delete apiErrors.details;
        if (apiErrors.code) forgetLinkCode();
        if (Object.keys(apiErrors).length > 0) {
            setFieldErrors(apiErrors);
            form.elements.namedItem(Object.keys(apiErrors)[0])?.focus();
        }
    }

    function change(name, value) {
        if (name === "code") forgetLinkCode();
        setValues((current) => ({ ...current, [name]: value }));
        setFieldErrors((current) => ({ ...current, [name]: "" }));
        setStatus("");
        send.clearError();
    }

    function changeMethod(value) {
        setMethod(value);
        setFieldErrors({});
        setStatus("");
        send.clearError();
    }

    // A refusal that isn't about one field: guardian details that don't match, a
    // request that already exists or was declined (409), or too many tries (429).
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
                <h2 className="m-0 type-section-title text-foreground">Link a student</h2>
            </CardHeader>
            <CardContent>
                <ConfirmEmailFirst>
                    <form
                        ref={formRef}
                        className="flex flex-col gap-4"
                        onSubmit={handleSubmit}
                        noValidate
                        aria-label="Link a student"
                    >
                        <FieldSet className="gap-3">
                            <FieldLegend variant="label" id="link-method" className="contents">
                                How do you want to link?
                            </FieldLegend>
                            <RadioGroup
                                aria-labelledby="link-method"
                                className="md:grid-cols-2"
                                value={method}
                                disabled={send.pending}
                                onValueChange={changeMethod}
                            >
                                {Object.entries(LINK_METHODS).map(([value, { label }]) => (
                                    <Label
                                        key={value}
                                        className="min-h-11 cursor-pointer gap-3 rounded-md border border-input px-3 py-2 font-normal has-data-checked:border-primary has-data-checked:bg-secondary"
                                    >
                                        <RadioGroupItem value={value} />
                                        <span className="leading-snug text-foreground">
                                            {label}
                                        </span>
                                    </Label>
                                ))}
                            </RadioGroup>
                        </FieldSet>
                        <p className="m-0 type-small text-muted-foreground">{line}</p>
                        <FieldGroup className="grid gap-4 md:grid-cols-2">
                            {fields.map(({ name, label, type = "text", placeholder }) => {
                                const id = `link-${name}`;
                                const error = fieldErrors[name];
                                return (
                                    <Field
                                        key={name}
                                        data-invalid={Boolean(error)}
                                        className="gap-2"
                                    >
                                        <FieldLabel htmlFor={id} className="text-foreground">
                                            {label}
                                        </FieldLabel>
                                        <Input
                                            id={id}
                                            name={name}
                                            type={type}
                                            autoComplete="off"
                                            placeholder={placeholder}
                                            value={values[name] ?? ""}
                                            aria-invalid={Boolean(error)}
                                            aria-describedby={error ? `${id}-error` : undefined}
                                            onChange={(event) => change(name, event.target.value)}
                                        />
                                        {error && (
                                            <FieldError id={`${id}-error`}>{error}</FieldError>
                                        )}
                                    </Field>
                                );
                            })}
                        </FieldGroup>
                        <ServerStartingNotice show={send.isSlow} className="m-0 empty:-mt-4" />
                        {formError && (
                            <Alert variant="destructive" aria-live="assertive">
                                <AlertDescription className="text-destructive">
                                    {formError}
                                </AlertDescription>
                            </Alert>
                        )}
                        <p
                            role="status"
                            className="m-0 type-small font-semibold text-foreground empty:-mt-4"
                        >
                            {status}
                        </p>
                        <div>
                            <Button type="submit" disabled={send.pending}>
                                {send.pending && (
                                    <Spinner data-icon="inline-start" aria-hidden="true" />
                                )}
                                {send.pending ? "Sending…" : button}
                            </Button>
                        </div>
                    </form>
                </ConfirmEmailFirst>
            </CardContent>
        </Card>
    );
}
