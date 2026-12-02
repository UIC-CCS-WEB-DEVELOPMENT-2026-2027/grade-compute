// Parent link requests, /admin/parent-links (spec/roles/admin.md §8, T-JM-75):
// requests the student already allowed, waiting ones first, 25 to a page
// (?status=, ?page=). A waiting one is approved after checking it against the
// school's guardian record, or rejected with a note the parent sees. Each
// decision is in the activity log.
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Pager } from "@/features/admin/components/Pager";
import { RejectWithNoteDialog } from "@/features/admin/components/RejectWithNoteDialog";
import { linkStatusLabel } from "@/features/admin/lib/accounts";
import { methodLabel } from "@/features/admin/lib/activity";
import { formatDay } from "@/features/admin/lib/dates";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { approveParentLink, fetchParentLinkRequests, rejectParentLink } from "@/services/admin";

const FILTERS = ["pending", "approved", "rejected"];

export function AdminParentLinks() {
    const [searchParams, setSearchParams] = useSearchParams();
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const statusFilter = searchParams.get("status") ?? "";
    const read = useApiData(["admin", "parent-links", statusFilter, page], (signal) =>
        fetchParentLinkRequests({ status: statusFilter || undefined, page }, { signal }),
    );
    const approve = useApiAction(approveParentLink);
    const [toReject, setToReject] = useState(null);
    const [status, setStatus] = useState("");
    const list = read.data;

    function showPage(next, filter = statusFilter) {
        const params = {};
        if (filter) params.status = filter;
        if (next > 1) params.page = String(next);
        setSearchParams(params);
    }

    async function handleApprove(link) {
        setStatus("");
        const result = await approve.run(link.id);
        if (result.ok) {
            setStatus(`${link.parent.name} can now follow ${link.student.name}'s official grades.`);
        } else if (result.error) {
            setStatus(result.error.apiMessage ?? result.error.message);
        }
    }

    let body;
    if (read.error && !list) {
        body = <LoadError what="The parent links" error={read.error} onRetry={read.reload} />;
    } else if (!list) {
        body = (
            <div className="flex flex-col gap-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the parent links…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-28 w-full" />
            </div>
        );
    } else if (list.items.length === 0) {
        body = (
            <EmptyState
                title="No parent link requests"
                description="A request shows here once the student has agreed to it."
            />
        );
    } else {
        body = (
            <>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {list.items.map((link) => (
                        <li
                            key={link.id}
                            className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <span className="flex min-w-0 flex-col gap-0.5">
                                    <span className="type-card-title wrap-anywhere text-foreground">
                                        {link.parent.name}, {link.relationship}
                                    </span>
                                    <span className="type-small wrap-anywhere text-muted-foreground">
                                        {link.parent.email} · asked {formatDay(link.requestedAt)}{" "}
                                        with {methodLabel(link.method)}
                                    </span>
                                    <span className="type-small wrap-anywhere text-foreground">
                                        For{" "}
                                        <Link
                                            to={`/admin/accounts/${link.student.id}`}
                                            className="inline-flex items-center tap:min-h-11"
                                        >
                                            {link.student.name}
                                        </Link>{" "}
                                        · {link.student.studentNumber ?? "no student number"} ·{" "}
                                        {link.student.programSection ?? "no section"}
                                    </span>
                                </span>
                                <Badge
                                    variant={link.status === "pending" ? "default" : "outline"}
                                    className="h-auto px-3 py-1"
                                >
                                    {linkStatusLabel(link.status)}
                                </Badge>
                            </div>
                            {link.status === "pending" ? (
                                <span className="flex flex-wrap gap-2">
                                    <Button
                                        onClick={() => handleApprove(link)}
                                        disabled={approve.pending}
                                        aria-label={`Approve ${link.parent.name} for ${link.student.name}`}
                                    >
                                        Approve
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={() => setToReject(link)}
                                        aria-label={`Reject ${link.parent.name} for ${link.student.name}`}
                                    >
                                        Reject
                                    </Button>
                                </span>
                            ) : (
                                <p className="m-0 type-small wrap-anywhere text-muted-foreground">
                                    {link.note && `Note: "${link.note}". `}
                                    {link.decidedBy &&
                                        `Decided by ${link.decidedBy} on ${formatDay(link.decidedAt)}.`}
                                </p>
                            )}
                        </li>
                    ))}
                </ul>
                <Pager
                    page={list.page}
                    lastPage={list.lastPage}
                    total={list.total}
                    onPage={(next) => showPage(next)}
                />
            </>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading
                    eyebrow="ADMINISTRATION"
                    title="Parent links"
                    description="Check each request against the school's guardian record before you approve it."
                />
                <label className="flex max-w-xs flex-col gap-1.5 type-small text-muted-foreground">
                    Show
                    <NativeSelect
                        className="w-full bg-card text-foreground"
                        value={statusFilter}
                        onChange={(event) => showPage(1, event.target.value)}
                    >
                        <NativeSelectOption value="">All, waiting ones first</NativeSelectOption>
                        {FILTERS.map((value) => (
                            <NativeSelectOption key={value} value={value}>
                                {linkStatusLabel(value)}
                            </NativeSelectOption>
                        ))}
                    </NativeSelect>
                </label>
                <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                    {status}
                </p>
                <ServerStartingNotice show={approve.isSlow} className="m-0 empty:hidden" />
                {body}
            </div>

            <RejectWithNoteDialog
                open={toReject !== null}
                title={`Reject ${toReject?.parent.name}'s request?`}
                description={`They won't see ${toReject?.student.name}'s grades. They see your note.`}
                reader="parent"
                reject={(note) => rejectParentLink(toReject.id, note)}
                onClose={() => setToReject(null)}
                onRejected={(link) => {
                    setStatus(`${link.parent.name}'s request was rejected.`);
                    setToReject(null);
                }}
            />
        </PageShell>
    );
}
