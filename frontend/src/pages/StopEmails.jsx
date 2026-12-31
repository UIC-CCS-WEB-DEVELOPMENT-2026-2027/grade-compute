// The page "Stop these emails" opens, /stop-emails (spec/roles/parent.md §8): it asks
// once, then turns off the weekly email of the parent it was sent to. It works without
// signing in. An email program that opens links by itself stops nothing.
import { useEffect, useRef, useState } from "react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { useLinkToken } from "@/hooks/useLinkToken";
import { wakeHost } from "@/services/api";
import { stopWeeklyEmails } from "@/services/parent";

const TEXT = "m-0 type-body text-foreground";

export function StopEmails() {
    const token = useLinkToken();

    useEffect(() => {
        wakeHost();
    }, []);

    return (
        <main className="flex min-h-dvh items-start justify-center bg-background p-6 md:items-center">
            <Card className="w-full max-w-md">
                <CardContent className="flex flex-col gap-5">
                    <StopQuestion key={token} token={token} />
                </CardContent>
            </Card>
        </main>
    );
}

// token: the link's, or null when the address holds none.
function StopQuestion({ token }) {
    const titleRef = useRef(null);
    const [isStopped, setIsStopped] = useState(false);
    const stop = useApiAction(stopWeeklyEmails);
    // The link doesn't work, so trying it again can't help.
    const refusal = stop.error?.fieldErrors.token;

    useEffect(() => {
        if (isStopped) titleRef.current?.focus();
    }, [isStopped]);

    async function handleStop() {
        const { ok } = await stop.run(token);
        if (ok) setIsStopped(true);
    }

    let title = "Stop the weekly emails?";
    let body;
    if (!token) {
        title = "Open the link again";
        body = (
            <p className={TEXT}>
                Open the link in our email again. This page needs it. You can also turn the emails
                off in Settings.
            </p>
        );
    } else if (isStopped) {
        title = "The emails are stopped";
        body = (
            <p className={TEXT}>
                You won&apos;t get these emails any more. You can turn them on again in Settings.
            </p>
        );
    } else {
        body = (
            <>
                <p className={TEXT}>
                    They say when there are new scores for a student you follow. You can still see
                    the scores in CompUGrade.
                </p>
                <ServerStartingNotice show={stop.isSlow} className="m-0 empty:-mt-5" />
                {stop.error && (
                    <Alert variant="destructive" aria-live="assertive">
                        <AlertDescription className="text-destructive">
                            {refusal ?? stop.error.message}
                        </AlertDescription>
                    </Alert>
                )}
                {!refusal && (
                    <div>
                        <Button type="button" disabled={stop.pending} onClick={handleStop}>
                            {stop.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {stop.pending ? "Stopping…" : "Stop them"}
                        </Button>
                    </div>
                )}
            </>
        );
    }

    return (
        <>
            <h1
                ref={titleRef}
                tabIndex={-1}
                className="m-0 type-page-title text-foreground outline-none"
            >
                {title}
            </h1>
            {body}
        </>
    );
}
