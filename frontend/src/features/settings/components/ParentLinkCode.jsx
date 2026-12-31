// The student's link for a parent in Settings, "Parents and guardians"
// (spec/roles/parent.md §2, T-JM-195): "Create a link" makes a code of 8 letters
// and digits and shows it three ways, as a QR code, a link and the code itself.
// It works once, for 48 hours, and is shown only here, once; a new one replaces
// it. Giving it to a parent is the student's agreement, so it links them at once.
// The student first says whether that parent also gets the weekly email (§8).
import { lazy, Suspense, useState } from "react";
import { CopyIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { useWeeklyEmailChoice } from "@/features/settings/hooks/useWeeklyEmailChoice";
import { useApiAction } from "@/hooks/useApiAction";
import { useNeedsEmail } from "@/hooks/useNeedsEmail";
import { makeParentLink } from "@/lib/parentLink";
import { createParentLinkCode } from "@/services/profile";
import { WeeklyEmailChoice } from "./WeeklyEmailChoice";

// Without its file there is no QR code, but the link and the code still show: an
// error here would take them away, and they can't be shown again.
const LinkQrCode = lazy(() =>
    import("./LinkQrCode").then(
        (m) => ({ default: m.LinkQrCode }),
        () => ({ default: () => null }),
    ),
);

function formatExpiry(expiresAt) {
    return new Date(expiresAt).toLocaleString("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "medium",
        timeStyle: "short",
    });
}

// made: { code, expiresAt, weeklyEmail }, the last only if the student was asked.
function MadeLink({ made }) {
    const [copied, setCopied] = useState("");
    const link = makeParentLink(made.code, window.location.origin);

    async function copy() {
        try {
            await navigator.clipboard.writeText(link);
            setCopied("Link copied.");
        } catch {
            setCopied("Select the link and copy it yourself.");
        }
    }

    return (
        <div className="flex flex-wrap items-start gap-4 rounded-lg border border-primary/20 bg-secondary p-4">
            <Suspense fallback={<Skeleton className="size-48 max-w-full rounded-lg" />}>
                <LinkQrCode link={link} />
            </Suspense>
            <div className="flex min-w-0 flex-1 basis-56 flex-col gap-3">
                <p role="status" className="m-0 type-small text-foreground">
                    Your link is ready. It shows only now, so let your parent scan it, or send it to
                    them.
                </p>
                <div className="flex flex-col items-start gap-2">
                    <span className="type-small break-all text-primary">{link}</span>
                    <Button type="button" variant="outline" onClick={copy}>
                        <CopyIcon data-icon="inline-start" aria-hidden="true" />
                        Copy link
                    </Button>
                    <span role="status" className="type-small text-muted-foreground empty:hidden">
                        {copied}
                    </span>
                </div>
                <div className="flex flex-col">
                    <span className="type-small text-muted-foreground">
                        Or give them the link code to type:
                    </span>
                    <span className="type-section-title tracking-widest break-all text-primary tabular-nums">
                        {made.code}
                    </span>
                </div>
                <span className="type-small text-muted-foreground">
                    Works until {formatExpiry(made.expiresAt)}.
                </span>
                {made.weeklyEmail !== undefined && (
                    <span className="type-small text-foreground">
                        {made.weeklyEmail
                            ? "This parent gets your grades, and a weekly email."
                            : "This parent gets your grades only."}
                    </span>
                )}
            </div>
        </div>
    );
}

export function ParentLinkCode() {
    const needsEmail = useNeedsEmail();
    const create = useApiAction(createParentLinkCode);
    const weekly = useWeeklyEmailChoice();
    // The code just made. It isn't shown again.
    const [made, setMade] = useState(null);

    async function handleCreate() {
        const answer = weekly.read();
        if (!answer) return;
        const result = await create.run(answer);
        if (result.ok) {
            setMade({ ...result.data, ...answer });
            // The next link may be for another parent.
            weekly.clear();
        } else if (result.error?.fieldErrors.weeklyEmail) {
            create.clearError();
            weekly.refuse(result.error.fieldErrors.weeklyEmail);
        }
    }

    return (
        <section aria-labelledby="parent-link-title" className="flex flex-col gap-3">
            <div>
                <h4 id="parent-link-title" className="m-0 type-body font-semibold text-foreground">
                    Link for a parent
                </h4>
                <p className="m-0 mt-1 type-small text-muted-foreground">
                    Anyone you give this to can follow your official grades. Give it only to your
                    parent or guardian. It works once, for 48 hours, and a new one replaces the old
                    one.
                </p>
            </div>
            {made && <MadeLink key={made.code} made={made} />}
            {weekly.isAsked && !needsEmail && (
                <WeeklyEmailChoice {...weekly.choice} disabled={create.pending} />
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
                    {create.pending ? "Creating…" : made ? "Create a new link" : "Create a link"}
                </Button>
            </div>
        </section>
    );
}
