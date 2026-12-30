// "Confirm your email" for an account that skipped it (SPEC.md §6, T-JM-177),
// in place of what waits for it: its children, for example the form to join a
// class. Once confirmed, it says so and shows them. A wrong email can be
// corrected first; that needs the password, because it is the sign-in name.
import { useEffect, useId, useRef, useState } from "react";
import { MailIcon } from "lucide-react";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { useNeedsEmail } from "@/hooks/useNeedsEmail";
import { useSession } from "@/hooks/useSession";
import { confirmEmail, sendEmailCode } from "@/services/auth";

const WAITING = {
    student:
        "You need it to join a class, see class invitations and link a parent. Your own subjects and grades work without it.",
    professor:
        "You need it to create a class, invite students, make a new class code and use your school's professor code.",
    parent: "You need it to link a student.",
};

const CORRECTION = [
    { name: "email", label: "Correct email", type: "email", autoComplete: "email" },
    {
        name: "currentPassword",
        label: "Your password",
        type: "password",
        autoComplete: "current-password",
    },
];

// className: the space around the notice. children: what waits.
export function ConfirmEmailFirst({ className, children }) {
    const isWaiting = useNeedsEmail();
    const [isDone, setIsDone] = useState(false);
    const doneRef = useRef(null);

    // The notice is gone, so the keyboard's place moves to what came of it.
    useEffect(() => {
        if (isDone) doneRef.current?.focus();
    }, [isDone]);

    if (isWaiting) return <Notice className={className} onConfirmed={() => setIsDone(true)} />;
    return (
        <>
            {isDone && (
                <div className={className}>
                    <p
                        ref={doneRef}
                        tabIndex={-1}
                        role="status"
                        className="m-0 type-small font-semibold text-success"
                    >
                        Your email is confirmed.
                    </p>
                </div>
            )}
            {children}
        </>
    );
}

function Notice({ className, onConfirmed }) {
    const id = useId();
    const { user } = useSession();
    // What the last code was asked with: { email }, or null before the first.
    const [sent, setSent] = useState(null);
    const [isCorrecting, setIsCorrecting] = useState(false);
    const [values, setValues] = useState({ email: "", currentPassword: "" });
    const send = useApiAction(sendEmailCode);
    const errors = send.error?.fieldErrors ?? {};
    const formError = send.error && Object.keys(errors).length === 0 ? send.error.message : "";

    async function handleSend(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const result = await send.run(isCorrecting ? values : undefined);
        if (result.ok) setSent(result.data);
        else form.elements?.namedItem(Object.keys(result.error?.fieldErrors ?? {})[0])?.focus();
    }

    function correct(next) {
        send.clearError();
        setSent(null);
        setIsCorrecting(next);
    }

    let body;
    if (sent) {
        body = (
            <EmailCodeForm
                email={sent.email}
                check={confirmEmail}
                onConfirmed={onConfirmed}
                resend={() => sendEmailCode(isCorrecting ? values : undefined)}
            >
                <Button type="button" variant="link" onClick={() => correct(true)}>
                    Wrong email?
                </Button>
            </EmailCodeForm>
        );
    } else {
        body = (
            <form onSubmit={handleSend} noValidate className="flex flex-col gap-4">
                {isCorrecting ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                        {CORRECTION.map(({ name, label, ...input }) => (
                            <Field key={name} data-invalid={Boolean(errors[name])}>
                                <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
                                <Input
                                    id={`${id}-${name}`}
                                    name={name}
                                    {...input}
                                    value={values[name]}
                                    aria-invalid={Boolean(errors[name])}
                                    aria-describedby={
                                        errors[name] ? `${id}-${name}-error` : undefined
                                    }
                                    onChange={(event) => {
                                        const { value } = event.target;
                                        setValues((all) => ({ ...all, [name]: value }));
                                        send.clearError();
                                    }}
                                    className="bg-card"
                                />
                                {errors[name] && (
                                    <FieldError id={`${id}-${name}-error`}>
                                        {errors[name]}
                                    </FieldError>
                                )}
                            </Field>
                        ))}
                    </div>
                ) : (
                    <p className="m-0 type-small wrap-anywhere text-foreground">
                        We&apos;ll send a code to{" "}
                        <strong className="font-semibold">{user.email}</strong>.
                    </p>
                )}
                <ServerStartingNotice show={send.isSlow} className="m-0 empty:-mt-4" />
                {formError && (
                    <p role="alert" className="m-0 type-small text-destructive">
                        {formError}
                    </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                    <Button type="submit" disabled={send.pending}>
                        {send.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {send.pending ? "Sending…" : "Send code"}
                    </Button>
                    <Button
                        type="button"
                        variant="link"
                        disabled={send.pending}
                        onClick={() => correct(!isCorrecting)}
                    >
                        {isCorrecting ? "Cancel" : "Wrong email?"}
                    </Button>
                </div>
            </form>
        );
    }

    return (
        <div className={className}>
            <section
                aria-labelledby={`${id}-title`}
                className="flex flex-col gap-4 rounded-xl border border-highlight-strong bg-highlight-soft p-4 md:p-5"
            >
                <div className="flex items-start gap-3">
                    <MailIcon
                        className="mt-1 size-5 shrink-0 text-highlight-text"
                        aria-hidden="true"
                    />
                    <div className="min-w-0">
                        <h2 id={`${id}-title`} className="m-0 type-card-title text-foreground">
                            Confirm your email
                        </h2>
                        <p className="m-0 mt-1 type-small text-foreground">{WAITING[user.role]}</p>
                    </div>
                </div>
                {body}
            </section>
        </div>
    );
}
