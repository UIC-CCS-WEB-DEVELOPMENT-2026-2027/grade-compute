// The student's parent links and requests in Settings, "Parents and
// guardians" (spec/roles/parent.md §2, spec/api.md §5.7). A request made with
// guardian details or the student's name and number waits for the student:
// Allow sends it on to the school, Decline ends it. The student can remove a
// link or a request, after a confirmation.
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
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import {
    allowParentLink,
    declineParentLink,
    fetchParentLinks,
    removeParentLink,
} from "@/services/profile";

const STATUS_LABELS = {
    waiting_for_student: "Waiting for you",
    pending: "Waiting for the school",
    approved: "Linked",
    rejected: "Not approved",
};

const STATUS_VARIANTS = {
    waiting_for_student: "default",
    pending: "secondary",
    approved: "secondary",
    rejected: "outline",
};

// The API's words for an answer to a request that no longer waits for one.
const NOT_WAITING = "This request isn't waiting for your answer.";

function LinkItem({ link, onRemove }) {
    const allow = useApiAction(allowParentLink);
    const decline = useApiAction(declineParentLink);
    const pending = allow.pending || decline.pending;
    const error = allow.error ?? decline.error;
    const waiting = link.status === "waiting_for_student";

    function answer(action, other) {
        if (pending) return;
        other.clearError();
        action.run(link.id);
    }

    return (
        <li className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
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
                    {link.parent.name} asks to see your official grades as your{" "}
                    {link.relationship.toLowerCase()}.
                </p>
            )}
            {link.status === "pending" && (
                <p className="m-0 type-small text-muted-foreground">
                    The school checks it against its guardian records.
                </p>
            )}
            {link.status === "approved" && (
                <p className="m-0 type-small text-muted-foreground">
                    They can see your official grades.
                </p>
            )}
            {link.status === "rejected" && (
                <p className="m-0 type-small text-muted-foreground">
                    This request wasn&apos;t approved.
                    {link.note && (
                        <>
                            {" "}
                            <span className="font-semibold text-foreground">
                                The school&apos;s note:
                            </span>{" "}
                            {link.note}
                        </>
                    )}
                </p>
            )}
            <ServerStartingNotice show={allow.isSlow || decline.isSlow} className="m-0" />
            {error && (
                <Alert variant="destructive" aria-live="assertive">
                    <AlertDescription className="text-destructive">
                        {error.status === 409 ? NOT_WAITING : error.message}
                    </AlertDescription>
                </Alert>
            )}
            <div className="flex flex-wrap gap-2">
                {waiting && (
                    <>
                        <Button disabled={pending} onClick={() => answer(allow, decline)}>
                            {allow.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {allow.pending ? "Allowing…" : "Allow"}
                        </Button>
                        <Button
                            variant="outline"
                            className="bg-card"
                            disabled={pending}
                            onClick={() => answer(decline, allow)}
                        >
                            {decline.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {decline.pending ? "Declining…" : "Decline"}
                        </Button>
                    </>
                )}
                {!waiting && (
                    <Button
                        variant="outline"
                        className="bg-card text-destructive"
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
                    <LinkItem key={link.id} link={link} onRemove={setToRemove} />
                ))}
            </ul>
        );
    }

    const approved = toRemove?.status === "approved";
    return (
        <section aria-labelledby="parent-links-title" className="flex flex-col gap-3">
            <div>
                <h4 id="parent-links-title" className="m-0 type-body font-semibold text-foreground">
                    Links and requests
                </h4>
                <p className="m-0 mt-1 type-small text-muted-foreground">
                    A parent sees your official grades only after you agree and the school approves.
                </p>
            </div>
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
