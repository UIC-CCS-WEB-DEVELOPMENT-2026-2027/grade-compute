// The student's parent link code in Settings, "Parents and guardians"
// (spec/roles/parent.md §2): "Create a link code" makes a code of
// 8 letters and digits that works for 48 hours. It is shown only here, once;
// a new code replaces the old one. Giving it to a parent is the student's
// agreement, so it links them at once.
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { useApiAction } from "@/hooks/useApiAction";
import { useNeedsEmail } from "@/hooks/useNeedsEmail";
import { createParentLinkCode } from "@/services/profile";

function formatExpiry(expiresAt) {
    return new Date(expiresAt).toLocaleString("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "medium",
        timeStyle: "short",
    });
}

export function ParentLinkCode() {
    const needsEmail = useNeedsEmail();
    const create = useApiAction(createParentLinkCode);
    // The code just made: { code, expiresAt }. It isn't shown again.
    const [made, setMade] = useState(null);

    async function handleCreate() {
        const result = await create.run();
        if (result.ok) setMade(result.data);
    }

    return (
        <section aria-labelledby="link-code-title" className="flex flex-col gap-3">
            <div>
                <h4 id="link-code-title" className="m-0 type-body font-semibold text-foreground">
                    Link code
                </h4>
                <p className="m-0 mt-1 type-small text-muted-foreground">
                    Anyone you give this code to can follow your official grades. Give it only to
                    your parent or guardian. It works once, for 48 hours, and a new code replaces
                    the old one.
                </p>
            </div>
            {made && (
                <div
                    role="status"
                    className="flex flex-col gap-1 rounded-lg border border-primary/20 bg-secondary px-4 py-3"
                >
                    <span className="type-small text-muted-foreground">
                        Your link code. It shows only now, so note it down.
                    </span>
                    <span className="type-section-title tracking-widest break-all text-primary tabular-nums">
                        {made.code}
                    </span>
                    <span className="type-small text-muted-foreground">
                        Works until {formatExpiry(made.expiresAt)}.
                    </span>
                </div>
            )}
            <ServerStartingNotice show={create.isSlow} className="m-0" />
            {create.error && (
                <Alert variant="destructive" aria-live="assertive">
                    <AlertDescription className="text-destructive">
                        {create.error.message}
                    </AlertDescription>
                </Alert>
            )}
            {needsEmail && (
                <p className="m-0 type-small text-foreground">
                    Confirm your email first, at the top of this page.
                </p>
            )}
            <div>
                <Button
                    variant="outline"
                    onClick={handleCreate}
                    disabled={create.pending || needsEmail}
                >
                    {create.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {create.pending
                        ? "Creating…"
                        : made
                          ? "Create a new link code"
                          : "Create a link code"}
                </Button>
            </div>
        </section>
    );
}
