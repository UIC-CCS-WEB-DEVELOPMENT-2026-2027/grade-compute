// The student's parent links and requests in Settings, "Parents and
// guardians" (spec/roles/parent.md §2, spec/api.md §5.7). A request made with
// guardian details waits for the student: Allow links them at once, Decline ends
// it for good (only a link code works after that, T-JM-169), so a declined request
// can't be removed. The student can remove a link, after a confirmation. Before Allow
// the student says whether that parent also gets the weekly email, and can change it
// beside a linked parent (§8).
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { ConfirmRemoveDialog } from "@/features/settings/components/ConfirmRemoveDialog";
import { useWeeklyEmailChoice } from "@/features/settings/hooks/useWeeklyEmailChoice";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { useNeedsEmail } from "@/hooks/useNeedsEmail";
import {
    allowParentLink,
    declineParentLink,
    fetchParentLinks,
    removeParentLink,
} from "@/services/profile";
import { describeParentRequest } from "@/lib/parentLink";
import { cn } from "@/lib/utils";
import { WeeklyEmailChoice } from "./WeeklyEmailChoice";
import { WeeklyEmailSwitch } from "./WeeklyEmailSwitch";

const STATUS_LABELS = {
    waiting_for_student: "Waiting for you",
    approved: "Linked",
    rejected: "Not approved",
};

const STATUS_VARIANTS = {
    waiting_for_student: "default",
    approved: "secondary",
    rejected: "outline",
};

// The API's words for an answer to a request that no longer waits for one.
const NOT_WAITING = "This request isn't waiting for your answer.";

// onChanged(link): the link as the API answers a change to it.
function LinkItem({ link, onRemove, onChanged }) {
    const needsEmail = useNeedsEmail();
    const allow = useApiAction(allowParentLink);
    const decline = useApiAction(declineParentLink);
    const weekly = useWeeklyEmailChoice();
    const pending = allow.pending || decline.pending;
    const error = allow.error ?? decline.error;
    const waiting = link.status === "waiting_for_student";
    // A request the student declined stays; only one rejected when the school's
    // approval step was removed has a note, and can go.
    const removable = link.status === "approved" || Boolean(link.note);

    async function handleAllow() {
        const answer = weekly.read();
        if (pending || !answer) return;
        decline.clearError();
        const { error: refusal } = await allow.run(link.id, answer);
        if (refusal?.fieldErrors.weeklyEmail) {
            allow.clearError();
            weekly.refuse(refusal.fieldErrors.weeklyEmail);
        }
    }

    function handleDecline() {
        if (pending) return;
        allow.clearError();
        decline.run(link.id);
    }

    return (
        <li
            className={cn(
                "flex flex-col gap-3 rounded-lg border border-border bg-muted p-4",
                waiting && "border-highlight-strong bg-highlight-soft",
            )}
        >
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col">
                    <span className="type-body font-semibold text-foreground">
                        {link.parent.name}
                    </span>
                    <span className="type-small break-all text-muted-foreground">
                        {link.relationship} · {link.parent.email}
                    </span>
                </div>
                <Badge variant={STATUS_VARIANTS[link.status]} className="h-auto px-3 py-1">
                    {STATUS_LABELS[link.status]}
                </Badge>
            </div>
            {waiting && (
                <p className="m-0 type-small font-semibold text-foreground">
                    {describeParentRequest(link)}
                </p>
            )}
            {link.status === "approved" && (
                <p className="m-0 type-small text-muted-foreground">
                    They can see your official grades.
                </p>
            )}
            {link.status === "approved" && weekly.canSendEmails && (
                <WeeklyEmailSwitch link={link} onSaved={onChanged} />
            )}
            {link.status === "rejected" && (
                <p className="m-0 type-small text-muted-foreground">
                    This request wasn&apos;t approved.
                    {link.note && (
                        <>
                            {" "}
                            <span className="font-semibold text-foreground">Note:</span> {link.note}
                        </>
                    )}
                </p>
            )}
            {waiting && needsEmail && (
                <p className="m-0 type-small text-foreground">
                    To allow it, confirm your email first, at the top of this page.
                </p>
            )}
            {waiting && weekly.isAsked && !needsEmail && (
                <WeeklyEmailChoice {...weekly.choice} disabled={pending} />
            )}
            <ServerStartingNotice show={allow.isSlow || decline.isSlow} className="m-0" />
            {error && (
                <Alert variant="destructive" aria-live="assertive">
                    <AlertDescription className="text-destructive">
                        {error.status === 409 ? NOT_WAITING : error.message}
                    </AlertDescription>
                </Alert>
            )}
            <div className="flex flex-wrap gap-2 empty:hidden">
                {waiting && (
                    <>
                        <Button disabled={pending || needsEmail} onClick={handleAllow}>
                            {allow.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {allow.pending ? "Allowing…" : "Allow"}
                        </Button>
                        <Button variant="outline" disabled={pending} onClick={handleDecline}>
                            {decline.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {decline.pending ? "Declining…" : "Decline"}
                        </Button>
                    </>
                )}
                {!waiting && removable && (
                    <Button
                        variant="destructive"
                        disabled={pending}
                        onClick={() => onRemove(link)}
                        aria-label={`Remove ${link.parent.name}'s ${link.status === "approved" ? "link" : "request"}`}
                    >
                        Remove
                    </Button>
                )}
            </div>
        </li>
    );
}

export function ParentLinks() {
    const read = useApiData(["parent-links"], (signal) => fetchParentLinks({ signal }));
    const links = read.data;
    const [toRemove, setToRemove] = useState(null);
    const removal = useApiAction(removeParentLink);

    function showChange(changed) {
        // The links as they are now: another switch may have been saved meanwhile.
        read.setData((current) => current.map((link) => (link.id === changed.id ? changed : link)));
    }

    async function confirmRemove() {
        const result = await removal.run(toRemove.id);
        if (result.ok) setToRemove(null);
    }

    let body;
    if (read.error && !links) {
        body = <LoadError what="Your parents' links" error={read.error} onRetry={read.reload} />;
    } else if (!links) {
        body = (
            <div aria-busy="true" className="flex flex-col gap-3">
                <span role="status" className="sr-only">
                    Loading your parents&apos; links…
                </span>
                <ServerStartingNotice show={read.isSlow} className="m-0" />
                <Skeleton className="h-20 w-full rounded-lg" />
            </div>
        );
    } else if (links.length === 0) {
        body = (
            <EmptyState
                title="No parents linked yet"
                description="When a parent or guardian asks to see your official grades, the request shows here."
            />
        );
    } else {
        body = (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {links.map((link) => (
                    <LinkItem
                        key={link.id}
                        link={link}
                        onRemove={setToRemove}
                        onChanged={showChange}
                    />
                ))}
            </ul>
        );
    }

    const approved = toRemove?.status === "approved";
    return (
        <section aria-labelledby="parent-links-title" className="flex flex-col gap-3">
            <h4 id="parent-links-title" className="m-0 type-body font-semibold text-foreground">
                Links and requests
            </h4>
            {body}
            <ConfirmRemoveDialog
                open={toRemove !== null}
                title={approved ? "Remove this link?" : "Remove this request?"}
                description={
                    toRemove
                        ? approved
                            ? `${toRemove.parent.name} won't see your official grades any more.`
                            : `${toRemove.parent.name}'s request will be removed.`
                        : ""
                }
                action={removal}
                onConfirm={confirmRemove}
                onClose={() => setToRemove(null)}
            />
        </section>
    );
}
