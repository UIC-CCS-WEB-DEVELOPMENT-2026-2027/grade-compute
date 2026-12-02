// Verification requests, /admin/requests (spec/roles/admin.md §5, T-JM-72): the
// subjects students added themselves, waiting ones first, 25 to a page
// (?status=, ?page=). A waiting one is linked to a professor's class (the
// student then confirms) or rejected with a note. Each decision is in the
// activity log.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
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
import { ProposeLinkDialog } from "@/features/admin/components/ProposeLinkDialog";
import { RejectWithNoteDialog } from "@/features/admin/components/RejectWithNoteDialog";
import { formatDay } from "@/features/admin/lib/dates";
import { describeClass, REQUEST_STATUSES, requestStatusLabel } from "@/features/admin/lib/requests";
import { useApiData } from "@/hooks/useApiData";
import { fetchVerificationRequests, rejectVerificationRequest } from "@/services/admin";

export function AdminRequests() {
    const [searchParams, setSearchParams] = useSearchParams();
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const statusFilter = searchParams.get("status") ?? "";
    const read = useApiData(["admin", "verification-requests", statusFilter, page], (signal) =>
        fetchVerificationRequests({ status: statusFilter || undefined, page }, { signal }),
    );
    const [toLink, setToLink] = useState(null);
    const [toReject, setToReject] = useState(null);
    const [status, setStatus] = useState("");
    const list = read.data;

    function showPage(next, filter = statusFilter) {
        const params = {};
        if (filter) params.status = filter;
        if (next > 1) params.page = String(next);
        setSearchParams(params);
    }

    let body;
    if (read.error && !list) {
        body = <LoadError what="The requests" error={read.error} onRetry={read.reload} />;
    } else if (!list) {
        body = (
            <div className="flex flex-col gap-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the requests…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
            </div>
        );
    } else if (list.items.length === 0) {
        body = (
            <EmptyState
                title="No requests"
                description="A request is made each time a student adds a subject themselves."
            />
        );
    } else {
        body = (
            <>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {list.items.map((request) => (
                        <li
                            key={request.id}
                            className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <span className="flex min-w-0 flex-col gap-0.5">
                                    <span className="type-card-title wrap-anywhere text-foreground">
                                        {request.subjectCode} · {request.subjectName}
                                    </span>
                                    <span className="type-small wrap-anywhere text-muted-foreground">
                                        {request.student.name} · {request.programSection} ·
                                        professor &quot;{request.professorName || "not given"}&quot;
                                        · {formatDay(request.requestedAt)}
                                    </span>
                                </span>
                                <Badge
                                    variant={request.status === "pending" ? "default" : "outline"}
                                    className="h-auto px-3 py-1"
                                >
                                    {requestStatusLabel(request.status)}
                                </Badge>
                            </div>
                            {request.status === "pending" ? (
                                <span className="flex flex-wrap gap-2">
                                    <Button
                                        onClick={() => setToLink(request)}
                                        aria-label={`Link ${request.student.name}'s ${request.subjectCode}`}
                                    >
                                        Link to a class
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={() => setToReject(request)}
                                        aria-label={`Reject ${request.student.name}'s ${request.subjectCode}`}
                                    >
                                        Reject
                                    </Button>
                                </span>
                            ) : (
                                <p className="m-0 type-small wrap-anywhere text-muted-foreground">
                                    {request.proposedClass &&
                                        `${describeClass(request.proposedClass)}. `}
                                    {request.note && `Note: "${request.note}". `}
                                    {request.decidedBy &&
                                        `Decided by ${request.decidedBy} on ${formatDay(request.decidedAt)}.`}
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
                    title="Requests"
                    description="Subjects students added themselves, waiting to be linked to their professor's class."
                />
                <label className="flex max-w-xs flex-col gap-1.5 type-small text-muted-foreground">
                    Show
                    <NativeSelect
                        className="w-full bg-card text-foreground"
                        value={statusFilter}
                        onChange={(event) => showPage(1, event.target.value)}
                    >
                        <NativeSelectOption value="">All, waiting ones first</NativeSelectOption>
                        {REQUEST_STATUSES.map((item) => (
                            <NativeSelectOption key={item.value} value={item.value}>
                                {item.label}
                            </NativeSelectOption>
                        ))}
                    </NativeSelect>
                </label>
                <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                    {status}
                </p>
                {body}
            </div>

            <ProposeLinkDialog
                request={toLink}
                onClose={() => setToLink(null)}
                onProposed={(request) => {
                    setStatus(
                        `Link proposed to ${request.student.name}. They are asked to confirm it.`,
                    );
                    setToLink(null);
                }}
            />
            <RejectWithNoteDialog
                open={toReject !== null}
                title={`Reject ${toReject?.subjectCode}?`}
                description={`${toReject?.student.name}'s subject stays usable, marked "Not verified". They see your note.`}
                reader="student"
                reject={(note) => rejectVerificationRequest(toReject.id, note)}
                onClose={() => setToReject(null)}
                onRejected={(request) => {
                    setStatus(`${request.student.name}'s ${request.subjectCode} was rejected.`);
                    setToReject(null);
                }}
            />
        </PageShell>
    );
}
