// The 6-digit code from the email (F1, T-JM-177), while registering and later:
// its field, Confirm and Send again. Nothing is sent twice, and the API's
// messages show under the code.
import { useEffect, useId, useRef, useState } from "react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";

const EMPTY = "Enter the 6 digits from the email.";

// email: where the code went. check(code): the services/ call that confirms it;
// onConfirmed(answer): after it did. resend(): sends another code. children:
// more buttons, after these two.
export function EmailCodeForm({ email, check, onConfirmed, resend, children }) {
    const id = useId();
    const codeRef = useRef(null);
    const [code, setCode] = useState("");
    const [error, setError] = useState("");
    const [status, setStatus] = useState("");
    const confirm = useApiAction(check);
    const send = useApiAction(resend);
    const pending = confirm.pending || send.pending;

    useEffect(() => {
        codeRef.current?.focus();
    }, []);

    function show(failure) {
        if (!failure) return;
        setError(Object.values(failure.fieldErrors)[0] ?? failure.message);
        codeRef.current?.focus();
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (pending) return;
        setStatus("");
        const digits = code.replace(/\s/g, "");
        if (!/^\d{6}$/.test(digits)) return show({ fieldErrors: {}, message: EMPTY });
        const result = await confirm.run(digits);
        if (result.ok) onConfirmed(result.data);
        else show(result.error);
    }

    async function handleResend() {
        if (pending) return;
        setError("");
        setStatus("");
        const result = await send.run();
        if (!result.ok) return show(result.error);
        setCode("");
        setStatus("We sent a new code. The old one doesn't work any more.");
        codeRef.current?.focus();
    }

    return (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <p id={`${id}-help`} className="m-0 type-small wrap-anywhere text-muted-foreground">
                We sent a 6-digit code to{" "}
                <strong className="font-semibold text-foreground">{email}</strong>. It works for 15
                minutes. If you don&apos;t see it, check your spam folder.
            </p>
            <Field data-invalid={Boolean(error)} className="gap-1.5">
                <FieldLabel htmlFor={`${id}-code`}>Code</FieldLabel>
                <Input
                    ref={codeRef}
                    id={`${id}-code`}
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    maxLength={9}
                    value={code}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${id}-error` : `${id}-help`}
                    onChange={(event) => {
                        setCode(event.target.value);
                        setError("");
                    }}
                    className="max-w-40 bg-card tracking-widest tabular-nums"
                />
                {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
            </Field>
            <ServerStartingNotice
                show={confirm.isSlow || send.isSlow}
                className="m-0 empty:-mt-4"
            />
            <p role="status" className="m-0 type-small text-foreground empty:-mt-4">
                {status}
            </p>
            <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={pending}>
                    {confirm.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {confirm.pending ? "Confirming…" : "Confirm"}
                </Button>
                <Button type="button" variant="outline" disabled={pending} onClick={handleResend}>
                    {send.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {send.pending ? "Sending…" : "Send again"}
                </Button>
                {children}
            </div>
        </form>
    );
}
