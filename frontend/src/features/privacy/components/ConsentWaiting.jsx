// "Waiting for your parent or guardian" (F31, T-JM-128): where the link went and until
// when it works, with another link or another email. The account opens by itself once
// they agree: the API is asked every half a minute, and when the student comes back to
// this tab.
import { useEffect, useState } from "react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useSaveConsent } from "@/features/privacy/hooks/useSaveConsent";
import { formatDate } from "@/lib/format";
import { refreshUser } from "@/services/auth";
import { ParentEmailForm } from "./ParentEmailForm";

const ASK_EVERY_MS = 30_000;

// onChanged(): after the link went to another email.
export function ConsentWaiting({ user, onChanged }) {
    const [isChanging, setIsChanging] = useState(false);
    const [status, setStatus] = useState("");
    const send = useSaveConsent();
    const hasEnded = new Date(user.consentUntil) <= new Date();
    // A new account's, or after a refusal; an account used before otherwise stays.
    const isGoing = user.deletedOn && new Date(user.deletedOn) > new Date();

    useEffect(() => {
        const ask = () => {
            if (document.visibilityState === "visible") refreshUser();
        };
        const timer = setInterval(ask, ASK_EVERY_MS);
        window.addEventListener("focus", ask);
        return () => {
            clearInterval(timer);
            window.removeEventListener("focus", ask);
        };
    }, []);

    async function sendAgain() {
        setStatus("");
        const { ok } = await send.run({ isMinor: true, parentEmail: user.parentEmail });
        if (ok) setStatus("We sent a new link. The old one doesn't work any more.");
    }

    const failure = send.error?.fieldErrors.parentEmail ?? send.formError;

    return (
        <>
            <div className="flex flex-col gap-2 type-body text-foreground">
                <p className="m-0 wrap-anywhere">
                    We sent a link to <strong className="font-semibold">{user.parentEmail}</strong>.
                    Once they agree, you can use CompUGrade.
                </p>
                <p className="m-0">
                    {hasEnded
                        ? `The link stopped working on ${formatDate(user.consentUntil)}. Send a new one.`
                        : `The link works until ${formatDate(user.consentUntil)}. If they don't see it, ask them to check their spam folder.`}
                </p>
                {isGoing && (
                    <p className="m-0">
                        {`This account is deleted on ${formatDate(user.deletedOn)}, unless your parent or guardian agrees.`}
                    </p>
                )}
            </div>
            {isChanging ? (
                <ParentEmailForm
                    user={user}
                    label="Send the link"
                    autoFocus
                    onSent={() => {
                        setIsChanging(false);
                        onChanged();
                    }}
                >
                    <Button type="button" variant="link" onClick={() => setIsChanging(false)}>
                        Cancel
                    </Button>
                </ParentEmailForm>
            ) : (
                <>
                    <ServerStartingNotice show={send.isSlow} className="m-0 empty:-mt-5" />
                    {failure && (
                        <Alert variant="destructive">
                            <AlertDescription className="text-destructive">
                                {failure}
                            </AlertDescription>
                        </Alert>
                    )}
                    <p role="status" className="m-0 type-small text-foreground empty:-mt-5">
                        {status}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={send.pending}
                            onClick={sendAgain}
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
                                setStatus("");
                                send.clearError();
                                setIsChanging(true);
                            }}
                        >
                            Use another email
                        </Button>
                    </div>
                </>
            )}
        </>
    );
}
