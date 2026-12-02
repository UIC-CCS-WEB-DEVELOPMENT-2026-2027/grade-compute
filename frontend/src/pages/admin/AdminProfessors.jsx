// Professor approvals, /admin/professors (spec/roles/admin.md §3, T-JM-71):
// professor accounts waiting for approval, 25 to a page (?page=), each with
// Approve or Reject (after a confirmation). Each decision is in the activity log.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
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
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Pager } from "@/features/admin/components/Pager";
import { formatDay } from "@/features/admin/lib/dates";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { approveProfessor, fetchAdminUsers, rejectProfessor } from "@/services/admin";

export function AdminProfessors() {
    const [searchParams, setSearchParams] = useSearchParams();
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const read = useApiData(["admin", "pending-professors", page], (signal) =>
        fetchAdminUsers({ role: "professor", status: "pending", page }, { signal }),
    );
    const approve = useApiAction(approveProfessor);
    const reject = useApiAction(rejectProfessor);
    const [toReject, setToReject] = useState(null);
    const [status, setStatus] = useState("");
    const list = read.data;

    async function handleApprove(user) {
        setStatus("");
        const result = await approve.run(user.id);
        if (result.ok) setStatus(`${user.name} can now use the professor workspace.`);
        else if (result.error) setStatus(result.error.apiMessage ?? result.error.message);
    }

    let body;
    if (read.error && !list) {
        body = <LoadError what="The professors" error={read.error} onRetry={read.reload} />;
    } else if (!list) {
        body = (
            <div className="flex flex-col gap-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the professors…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
            </div>
        );
    } else if (list.items.length === 0) {
        body = (
            <EmptyState
                title="No professors waiting"
                description="New professor accounts wait here for your approval."
            />
        );
    } else {
        body = (
            <>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {list.items.map((user) => (
                        <li
                            key={user.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
                        >
                            <span className="flex min-w-0 flex-col gap-0.5">
                                <span className="type-card-title wrap-anywhere text-foreground">
                                    {user.name}
                                </span>
                                <span className="type-small wrap-anywhere text-muted-foreground">
                                    {user.email} · registered {formatDay(user.registeredAt)}
                                </span>
                            </span>
                            <span className="flex gap-2">
                                <Button
                                    onClick={() => handleApprove(user)}
                                    disabled={approve.pending}
                                    aria-label={`Approve ${user.name}`}
                                >
                                    Approve
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => setToReject(user)}
                                    aria-label={`Reject ${user.name}`}
                                >
                                    Reject
                                </Button>
                            </span>
                        </li>
                    ))}
                </ul>
                <Pager
                    page={list.page}
                    lastPage={list.lastPage}
                    total={list.total}
                    onPage={(next) => setSearchParams({ page: String(next) })}
                />
            </>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading
                    eyebrow="ADMINISTRATION"
                    title="Professors"
                    description="Professor accounts waiting for your approval."
                />
                <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                    {status}
                </p>
                <ServerStartingNotice show={approve.isSlow} className="m-0 empty:hidden" />
                {body}
            </div>

            <AlertDialog
                open={toReject !== null}
                onOpenChange={(open) => {
                    if (open || reject.pending) return;
                    setToReject(null);
                    reject.clearError();
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Reject {toReject?.name}?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Their account is deactivated. Signing in then says "This account is
                            deactivated. Contact your school's administrator."
                        </AlertDialogDescription>
                        {reject.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {reject.error.apiMessage ?? reject.error.message}
                            </p>
                        )}
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={reject.pending}>
                            Keep waiting
                        </AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={reject.pending}
                            onClick={async () => {
                                const result = await reject.run(toReject.id);
                                if (!result.ok) return;
                                setStatus(`${toReject.name}'s account was rejected.`);
                                setToReject(null);
                            }}
                        >
                            {reject.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            Reject account
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </PageShell>
    );
}
