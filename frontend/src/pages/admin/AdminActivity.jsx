// The activity log, /admin/activity (spec/roles/admin.md §9, T-JM-75): every
// administrator action, newest first, 25 to a page, read only. Filters:
// administrator, action and Manila dates, all in the address (?userId=,
// ?action=, ?from=, ?to=, ?page=).
import { useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Pager } from "@/features/admin/components/Pager";
import { ACTIONS, actionLabel } from "@/features/admin/lib/activity";
import { formatMoment } from "@/features/admin/lib/dates";
import { useApiData } from "@/hooks/useApiData";
import { fetchAdminUsers, fetchAuditLogs } from "@/services/admin";

const FILTER_KEYS = ["userId", "action", "from", "to"];

export function AdminActivity() {
    const [searchParams, setSearchParams] = useSearchParams();
    const filters = Object.fromEntries(
        FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]),
    );
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const read = useApiData(["admin", "audit-logs", filters, page], (signal) =>
        fetchAuditLogs(
            {
                ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== "")),
                page,
            },
            { signal },
        ),
    );
    const admins = useApiData(["admin", "users", "admins"], (signal) =>
        fetchAdminUsers({ role: "admin" }, { signal }),
    ).data;
    const list = read.data;

    function show(changes, nextPage = 1) {
        const next = { ...filters, ...changes };
        const params = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== ""));
        if (nextPage > 1) params.page = String(nextPage);
        setSearchParams(params);
    }

    let body;
    if (read.error?.response?.status === 422) {
        body = (
            <p role="alert" className="m-0 type-small text-destructive">
                {read.error.message}
            </p>
        );
    } else if (read.error && !list) {
        body = <LoadError what="The activity log" error={read.error} onRetry={read.reload} />;
    } else if (!list) {
        body = (
            <div className="flex flex-col gap-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the activity log…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
            </div>
        );
    } else if (list.items.length === 0) {
        body = (
            <EmptyState
                title="No activity"
                description="Administrators' actions show here, newest first."
            />
        );
    } else {
        body = (
            <>
                <ol className="m-0 flex list-none flex-col gap-3 p-0">
                    {list.items.map((entry) => (
                        <li
                            key={entry.id}
                            className="flex flex-col gap-0.5 rounded-xl border border-border bg-card p-4"
                        >
                            <span className="wrap-anywhere text-foreground">{entry.summary}</span>
                            <span className="type-small wrap-anywhere text-muted-foreground">
                                {actionLabel(entry.action)} ·{" "}
                                {entry.adminName ?? "A removed administrator"} ·{" "}
                                {formatMoment(entry.at)}
                            </span>
                        </li>
                    ))}
                </ol>
                <Pager
                    page={list.page}
                    lastPage={list.lastPage}
                    total={list.total}
                    onPage={(next) => show({}, next)}
                />
            </>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading
                    eyebrow="ADMINISTRATION"
                    title="Activity"
                    description="Every administrator action, newest first. Entries can't be changed, and are deleted after two years."
                />
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <label className="flex flex-col gap-1.5 type-small text-muted-foreground">
                        Administrator
                        <NativeSelect
                            className="w-full bg-card text-foreground"
                            value={filters.userId}
                            onChange={(event) => show({ userId: event.target.value })}
                        >
                            <NativeSelectOption value="">Every administrator</NativeSelectOption>
                            {(admins?.items ?? []).map((admin) => (
                                <NativeSelectOption key={admin.id} value={String(admin.id)}>
                                    {admin.name}
                                </NativeSelectOption>
                            ))}
                        </NativeSelect>
                    </label>
                    <label className="flex flex-col gap-1.5 type-small text-muted-foreground">
                        Action
                        <NativeSelect
                            className="w-full bg-card text-foreground"
                            value={filters.action}
                            onChange={(event) => show({ action: event.target.value })}
                        >
                            <NativeSelectOption value="">Every action</NativeSelectOption>
                            {ACTIONS.map((item) => (
                                <NativeSelectOption key={item.value} value={item.value}>
                                    {item.label}
                                </NativeSelectOption>
                            ))}
                        </NativeSelect>
                    </label>
                    <label className="flex flex-col gap-1.5 type-small text-muted-foreground">
                        From
                        <Input
                            type="date"
                            className="bg-card text-foreground"
                            value={filters.from}
                            onChange={(event) => show({ from: event.target.value })}
                        />
                    </label>
                    <label className="flex flex-col gap-1.5 type-small text-muted-foreground">
                        To
                        <Input
                            type="date"
                            className="bg-card text-foreground"
                            value={filters.to}
                            onChange={(event) => show({ to: event.target.value })}
                        />
                    </label>
                </div>
                {body}
            </div>
        </PageShell>
    );
}
