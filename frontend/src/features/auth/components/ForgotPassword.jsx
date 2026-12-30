// "Forgot password?" on the sign-in page (F1, T-JM-125): the email, then where to look
// for the link. It never says whether an account uses the email, because the API doesn't.
import { useEffect, useRef, useState } from "react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { AuthTextField } from "@/features/auth/components/AuthTextField";
import { getEmailError } from "@/features/auth/lib/accounts";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { fetchRegisterOptions, sendResetLink } from "@/services/auth";

// initialEmail: what was typed in Log In. onBack(email): Log In again.
export function ForgotPassword({ initialEmail, onBack }) {
    const titleRef = useRef(null);
    const emailRef = useRef(null);
    const [email, setEmail] = useState(initialEmail);
    const [isSent, setIsSent] = useState(false);
    const [emailError, setEmailError] = useState("");
    const [message, setMessage] = useState("");
    const [status, setStatus] = useState("");
    const send = useApiAction(sendResetLink);
    // Whether the site can send emails at all.
    const options = useApiData(["register-options"], (signal) => fetchRegisterOptions({ signal }));
    const cannotSend = options.data?.emailCode === false || send.error?.status === 404;

    useEffect(() => {
        titleRef.current?.focus();
    }, [isSent]);

    function showEmailError(text) {
        setEmailError(text);
        emailRef.current?.focus();
    }

    async function sendLink() {
        if (send.pending) return false;
        setMessage("");
        setStatus("");
        const { ok, error } = await send.run(email.trim());
        if (error?.fieldErrors.email && !isSent) showEmailError(error.fieldErrors.email);
        else if (error) setMessage(error.message);
        return ok;
    }

    async function handleSubmit(event) {
        event.preventDefault();
        const found = getEmailError(email);
        if (found) showEmailError(found);
        else if (await sendLink()) setIsSent(true);
    }

    async function handleResend() {
        if (await sendLink()) {
            setStatus(
                "If an account uses it, another link is on its way. Only the newest link works.",
            );
        }
    }

    const back = (
        <Button type="button" variant="ghost" onClick={() => onBack(email.trim())}>
            Back to log in
        </Button>
    );
    const failure = message && (
        <Alert variant="destructive">
            <AlertDescription className="text-destructive">{message}</AlertDescription>
        </Alert>
    );

    return (
        <div className="my-6 flex animate-auth-content-enter flex-col gap-4 motion-reduce:animate-auth-fade-in">
            <h2
                id="auth-title"
                ref={titleRef}
                tabIndex={-1}
                className="m-0 type-page-title text-foreground outline-none"
            >
                {isSent && !cannotSend ? "Check your email." : "Reset your password."}
            </h2>
            {cannotSend ? (
                <>
                    <p className="m-0 type-body text-foreground">
                        This site can&apos;t send emails yet. Ask your school to set a new password
                        for you.
                    </p>
                    <div>{back}</div>
                </>
            ) : isSent ? (
                <>
                    <p className="m-0 type-body wrap-anywhere text-foreground">
                        If an account uses <strong className="font-semibold">{email.trim()}</strong>
                        , we sent a link to it. It works once, for 60 minutes. If you don&apos;t see
                        it, check your spam folder.
                    </p>
                    {failure}
                    <ServerStartingNotice show={send.isSlow} className="m-0 empty:-mt-4" />
                    <p role="status" className="m-0 type-small text-foreground empty:-mt-4">
                        {status}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={send.pending}
                            onClick={handleResend}
                        >
                            {send.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {send.pending ? "Sending…" : "Send again"}
                        </Button>
                        <Button
                            type="button"
                            variant="link"
                            disabled={send.pending}
                            onClick={() => {
                                setMessage("");
                                setStatus("");
                                setIsSent(false);
                            }}
                        >
                            Use another email
                        </Button>
                        {back}
                    </div>
                </>
            ) : (
                <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
                    <AuthTextField
                        ref={emailRef}
                        id="identifier"
                        label="Email"
                        hint="We'll send a link to it, to choose a new password."
                        error={emailError}
                        type="email"
                        value={email}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        onChange={(event) => {
                            setEmail(event.target.value);
                            setEmailError("");
                            setMessage("");
                        }}
                        placeholder="you@university.edu"
                    />
                    {failure}
                    <Button type="submit" size="lg" className="w-full" disabled={send.pending}>
                        {send.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {send.pending ? "Sending…" : "Send link"}
                    </Button>
                    <ServerStartingNotice show={send.isSlow} className="m-0 text-center" />
                    {back}
                </form>
            )}
        </div>
    );
}
