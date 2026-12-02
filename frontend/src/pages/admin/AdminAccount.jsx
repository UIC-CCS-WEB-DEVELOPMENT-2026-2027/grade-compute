// One account, /admin/accounts/:userId (spec/roles/admin.md §4, T-JM-73): its
// name, email, role, status, registration date and (for a student) section, its
// parent links, and the administrator's actions: Deactivate or Reactivate after
// a confirmation, a temporary password, and removing a parent link after a
// confirmation (T-JM-75). Nothing else of the account's data.
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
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
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { TemporaryPasswordDialog } from "@/features/admin/components/TemporaryPasswordDialog";
import { linkStatusLabel, roleLabel, statusLabel } from "@/features/admin/lib/accounts";
import { formatDay } from "@/features/admin/lib/dates";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";
import { fetchAdminUser, removeParentLink, setAccountStatus } from "@/services/admin";

export function AdminAccount() {
    const { userId } = useParams();
    const { user: me } = useSession();
    const read = useApiData(["admin", "user", userId], (signal) =>
        fetchAdminUser(userId, { signal }),
    );
    const account = read.data;
    const [confirming, setConfirming] = useState(false);
    const [settingPassword, setSettingPassword] = useState(false);
    const [status, setStatus] = useState("");
    const [toRemove, setToRemove] = useState(null);
    const remove = useApiAction((link) => removeParentLink(link.id));
    const change = useApiAction((next) => setAccountStatus(account.id, next));
    const deactivating = account?.status === "active";

    let body;
    if (read.error?.response?.status === 404) {
        body = (
            <EmptyState
                title="This account isn't available"
                description="It may have been deleted."
                actions={
                    <Link to="/admin/accounts" className={cn(buttonVariants(), "no-underline")}>
                        Back to Accounts
                    </Link>
                }
            />
        );
    } else if (read.error && !account) {
        body = <LoadError what="This account" error={read.error} onRetry={read.reload} />;
    } else if (!account) {
        body = (
            <div className="flex flex-col gap-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the account…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-40 w-full" />
            </div>
        );
    } else {
        const links = account.parentLinks ?? [];
        body = (
            <div className="flex flex-col gap-6">
                <Card>
                    <CardContent className="flex flex-col gap-4">
                        <dl className="m-0 grid gap-3 sm:grid-cols-2">
                            {[
                                ["Email", account.email],
                                ["Role", roleLabel(account.role)],
                                ["Status", statusLabel(account.status)],
                                ["Registered", formatDay(account.registeredAt)],
                                account.programSection && ["Section", account.programSection],
                            ]
                                .filter(Boolean)
                                .map(([term, value]) => (
                                    <div key={term} className="flex flex-col gap-0.5">
                                        <dt className="type-small text-muted-foreground">{term}</dt>
                                        <dd className="m-0 wrap-anywhere text-foreground">
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                        </dl>
                        {account.mustChangePassword && (
                            <p className="m-0 type-small text-muted-foreground">
                                They must choose a new password when they next sign in.
                            </p>
                        )}
                        {account.status !== "pending" && (
                            <div className="flex flex-wrap gap-2">
                                {account.id !== me?.id && (
                                    <Button
                                        variant={deactivating ? "outline" : "default"}
                                        onClick={() => setConfirming(true)}
                                    >
                                        {deactivating ? "Deactivate" : "Reactivate"}
                                    </Button>
                                )}
                                <Button variant="outline" onClick={() => setSettingPassword(true)}>
                                    Temporary password
                                </Button>
                            </div>
                        )}
                        {account.status === "pending" && (
                            <p className="m-0 type-small text-muted-foreground">
                                This professor is waiting for approval.{" "}
                                <Link to="/admin/professors">Approve or reject them</Link>.
                            </p>
                        )}
                    </CardContent>
                </Card>
                {(account.role === "student" || account.role === "parent") && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Parent links</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {links.length === 0 ? (
                                <p className="m-0 type-small text-muted-foreground">
                                    No parent links.
                                </p>
                            ) : (
                                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                                    {links.map((link) => (
                                        <li
                                            key={link.id}
                                            className="flex flex-wrap items-center justify-between gap-2"
                                        >
                                            <span className="flex min-w-0 flex-col">
                                                <Link
                                                    to={`/admin/accounts/${link.otherId}`}
                                                    className="inline-flex items-center wrap-anywhere tap:min-h-11"
                                                >
                                                    {link.otherName}
                                                </Link>
                                                <span className="type-small text-muted-foreground">
                                                    {link.relationship} ·{" "}
                                                    {formatDay(link.createdAt)}
                                                </span>
                                            </span>
                                            <span className="flex items-center gap-2">
                                                <Badge
                                                    variant="outline"
                                                    className="h-auto px-3 py-1"
                                                >
                                                    {linkStatusLabel(link.status)}
                                                </Badge>
                                                <Button
                                                    variant="outline"
                                                    onClick={() => setToRemove(link)}
                                                    aria-label={`Remove the link with ${link.otherName}`}
                                                >
                                                    Remove
                                                </Button>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                )}
            </div>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <Link
                    to="/admin/accounts"
                    className="inline-flex items-center self-start type-small tap:min-h-11"
                >
                    Back to Accounts
                </Link>
                <PageHeading
                    eyebrow="ACCOUNT"
                    title={account?.name ?? "Account"}
                    description="What an administrator sees of this account."
                />
                <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                    {status}
                </p>
                {body}
            </div>

            <AlertDialog
                open={confirming}
                onOpenChange={(open) => {
                    if (open || change.pending) return;
                    setConfirming(false);
                    change.clearError();
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {deactivating ? "Deactivate" : "Reactivate"} {account?.name}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {deactivating
                                ? "They are signed out everywhere, and signing in says the account is deactivated."
                                : "They can sign in again with their password."}
                        </AlertDialogDescription>
                        {change.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {change.error.message}
                            </p>
                        )}
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={change.pending}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            variant={deactivating ? "destructive" : "default"}
                            disabled={change.pending}
                            onClick={async () => {
                                const next = deactivating ? "deactivated" : "active";
                                const result = await change.run(next);
                                if (!result.ok) return;
                                setConfirming(false);
                                setStatus(
                                    next === "active"
                                        ? `${account.name}'s account is active again.`
                                        : `${account.name}'s account is deactivated.`,
                                );
                            }}
                        >
                            {change.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {deactivating ? "Deactivate account" : "Reactivate account"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <AlertDialog
                open={toRemove !== null}
                onOpenChange={(open) => {
                    if (open || remove.pending) return;
                    setToRemove(null);
                    remove.clearError();
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Remove the link with {toRemove?.otherName}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            The parent no longer sees the student&apos;s grades, and each of them
                            sees that the link is gone.
                        </AlertDialogDescription>
                        {remove.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {remove.error.message}
                            </p>
                        )}
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={remove.pending}>Keep it</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={remove.pending}
                            onClick={async () => {
                                const result = await remove.run(toRemove);
                                if (!result.ok) return;
                                setStatus(`The link with ${toRemove.otherName} was removed.`);
                                setToRemove(null);
                            }}
                        >
                            {remove.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            Remove link
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <TemporaryPasswordDialog
                account={settingPassword ? account : null}
                onClose={() => setSettingPassword(false)}
                onSet={() => {
                    setSettingPassword(false);
                    setStatus(`${account.name} must choose a new password when they next sign in.`);
                }}
            />
        </PageShell>
    );
}
