// A class's invitations that no student has accepted yet (spec/roles/professor.md
// §3, T-JM-161), each with Cancel, and Cancel all. One the student declined
// looks the same. With none, nothing shows.
import { useRef, useState } from "react";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { countInvitations } from "@/features/professor/lib/invitations";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { formatDate } from "@/lib/format";
import {
    cancelAllInvitations,
    cancelInvitation,
    fetchClassInvitations,
} from "@/services/invitations";

// How many show before "Show all".
const FIRST = 10;

// classId: the class.
export function WaitingInvitations({ classId }) {
    const read = useApiData(["class-invitations", classId], (signal) =>
        fetchClassInvitations(classId, { signal }),
    );
    const [showsAll, setShowsAll] = useState(false);
    const [isAsking, setIsAsking] = useState(false);
    const [cancelling, setCancelling] = useState(null);
    const cancel = useApiAction((id) => cancelInvitation(classId, id));
    const cancelAll = useApiAction(() => cancelAllInvitations(classId));
    const titleRef = useRef(null);
    const invitations = read.data ?? [];

    if (read.error && !read.data) {
        return <LoadError what="The invitations" error={read.error} onRetry={read.reload} />;
    }
    if (invitations.length === 0) return null;

    async function handleCancel(id) {
        setCancelling(id);
        const result = await cancel.run(id);
        // Accepted or cancelled elsewhere meanwhile: it isn't waiting either way.
        const isGone = result.error?.status === 404;
        if (isGone) cancel.clearError();
        // Shown at once; the list is read again a moment later (spec/api.md §6).
        if (!result.ok && !isGone) return;
        // Its button goes with it, so the keyboard's place moves to the heading.
        titleRef.current?.focus();
        read.setData((all) => all.filter((item) => item.id !== id));
    }

    const shown = showsAll ? invitations : invitations.slice(0, FIRST);

    return (
        <Card role="region" aria-labelledby="waiting-invitations-title">
            <CardContent className="flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
                        <div className="flex items-center gap-2">
                            <h2
                                ref={titleRef}
                                tabIndex={-1}
                                id="waiting-invitations-title"
                                className="m-0 type-section-title text-foreground"
                            >
                                Invitations waiting
                            </h2>
                            <Badge variant="secondary" className="rounded-md">
                                {invitations.length}
                            </Badge>
                        </div>
                        <p className="m-0 type-small text-muted-foreground">
                            An invitation stays here until the student joins or you cancel it.
                        </p>
                    </div>
                    {invitations.length > 1 && (
                        <Button type="button" variant="outline" onClick={() => setIsAsking(true)}>
                            Cancel all
                        </Button>
                    )}
                </div>
                <ul
                    aria-label="Invitations waiting"
                    className="m-0 flex list-none flex-col gap-2 p-0"
                >
                    {shown.map((invitation) => (
                        <li
                            key={invitation.id}
                            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-border bg-muted px-4 py-2"
                        >
                            <span className="flex min-w-0 flex-1 basis-56 flex-col">
                                <span className="type-body font-semibold wrap-anywhere text-foreground">
                                    {invitation.email}
                                </span>
                                <span className="type-small text-muted-foreground">
                                    Waiting for the student · {formatDate(invitation.sentAt)}
                                </span>
                            </span>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={cancel.pending}
                                aria-label={`Cancel the invitation to ${invitation.email}`}
                                onClick={() => handleCancel(invitation.id)}
                            >
                                {cancel.pending && cancelling === invitation.id && (
                                    <Spinner data-icon="inline-start" aria-hidden="true" />
                                )}
                                Cancel
                            </Button>
                        </li>
                    ))}
                </ul>
                {cancel.error && (
                    <p role="alert" className="m-0 type-small text-destructive">
                        {cancel.error.message}
                    </p>
                )}
                {invitations.length > FIRST && (
                    <Button
                        type="button"
                        variant="link"
                        className="self-start px-0"
                        aria-expanded={showsAll}
                        onClick={() => setShowsAll(!showsAll)}
                    >
                        {showsAll ? "Show fewer" : `Show all ${invitations.length}`}
                    </Button>
                )}
            </CardContent>

            <AlertDialog
                open={isAsking}
                onOpenChange={(open) => {
                    if (cancelAll.pending) return;
                    setIsAsking(open);
                    cancelAll.clearError();
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Cancel {countInvitations(invitations.length)}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            These students can no longer accept them. You can invite them again.
                        </AlertDialogDescription>
                        {cancelAll.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {cancelAll.error.message}
                            </p>
                        )}
                        <ServerStartingNotice show={cancelAll.isSlow} className="m-0" />
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={cancelAll.pending}>
                            Keep them
                        </AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={cancelAll.pending}
                            onClick={async () => {
                                const result = await cancelAll.run();
                                if (!result.ok) return;
                                setIsAsking(false);
                                read.setData([]);
                            }}
                        >
                            {cancelAll.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {cancelAll.pending ? "Cancelling…" : "Cancel all"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Card>
    );
}
