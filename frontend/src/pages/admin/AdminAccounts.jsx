// Accounts, /admin/accounts (spec/roles/admin.md §4, T-JM-73): every account, 25
// to a page, with a name or email search and the role and status filters, all in
// the address (?role=, ?status=, ?search=, ?page=). Each opens its own page.
// New administrator creates one.
import { ChevronRightIcon } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { NewAdministratorDialog } from "@/features/admin/components/NewAdministratorDialog";
import { Pager } from "@/features/admin/components/Pager";
import {
    accountsQuery,
    ROLE_LABELS,
    roleLabel,
    STATUS_LABELS,
    statusLabel,
} from "@/features/admin/lib/accounts";
import { formatDay } from "@/features/admin/lib/dates";
import { useApiData } from "@/hooks/useApiData";
import { fetchAdminUsers } from "@/services/admin";

export function AdminAccounts() {
    const [searchParams, setSearchParams] = useSearchParams();
    const filters = {
        role: searchParams.get("role") ?? "",
        status: searchParams.get("status") ?? "",
        search: searchParams.get("search") ?? "",
        page: Math.max(1, Number(searchParams.get("page")) || 1),
    };
    const [search, setSearch] = useState(filters.search);
    const [creating, setCreating] = useState(false);
    const [status, setStatus] = useState("");
    const read = useApiData(["admin", "users", filters], (signal) =>
        fetchAdminUsers(
            {
                role: filters.role || undefined,
                status: filters.status || undefined,
                search: filters.search || undefined,
                page: filters.page,
            },
            { signal },
        ),
    );
    const list = read.data;

    function show(changes) {
        setSearchParams(accountsQuery({ ...filters, page: 1, ...changes }));
    }

    let body;
    if (read.error && !list) {
        body = <LoadError what="The accounts" error={read.error} onRetry={read.reload} />;
    } else if (!list) {
        body = (
            <div className="flex flex-col gap-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the accounts…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
            </div>
        );
    } else if (list.items.length === 0) {
        body = (
            <EmptyState
                title="No accounts match"
                description="Try another name or email, or clear the filters."
            />
        );
    } else {
        body = (
            <>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {list.items.map((user) => (
                        <li key={user.id}>
                            <Link
                                to={`/admin/accounts/${user.id}`}
                                className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-foreground no-underline hover:border-primary focus-visible:border-primary"
                            >
                                <span className="flex min-w-0 flex-col gap-0.5">
                                    <span className="type-card-title wrap-anywhere">
                                        {user.name}
                                    </span>
                                    <span className="type-small wrap-anywhere text-muted-foreground">
                                        {user.email} · {roleLabel(user.role)}
                                        {user.programSection && ` · ${user.programSection}`} ·
                                        registered {formatDay(user.registeredAt)}
                                    </span>
                                </span>
                                <span className="flex shrink-0 items-center gap-2">
                                    {user.status !== "active" && (
                                        <Badge variant="outline" className="h-auto px-3 py-1">
                                            {statusLabel(user.status)}
                                        </Badge>
                                    )}
                                    <ChevronRightIcon aria-hidden="true" className="size-5" />
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
                <Pager
                    page={list.page}
                    lastPage={list.lastPage}
                    total={list.total}
                    onPage={(page) => show({ page })}
                />
            </>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <PageHeading
                        eyebrow="ADMINISTRATION"
                        title="Accounts"
                        description="Every account in CompUGrade."
                    />
                    <Button onClick={() => setCreating(true)}>New administrator</Button>
                </div>
                <div className="flex flex-col gap-3 md:flex-row md:items-end">
                    <form
                        role="search"
                        className="flex min-w-0 flex-1 flex-col gap-1.5"
                        onSubmit={(event) => {
                            event.preventDefault();
                            show({ search });
                        }}
                    >
                        <label
                            htmlFor="account-search"
                            className="type-small text-muted-foreground"
                        >
                            Name or email
                        </label>
                        <div className="flex gap-3">
                            <Input
                                id="account-search"
                                type="search"
                                className="min-w-0 flex-1"
                                value={search}
                                maxLength={100}
                                onChange={(event) => setSearch(event.target.value)}
                            />
                            <Button type="submit" variant="outline">
                                Search
                            </Button>
                        </div>
                    </form>
                    <div className="grid grid-cols-2 gap-3">
                        <label className="flex flex-col gap-1.5 type-small text-muted-foreground">
                            Role
                            <NativeSelect
                                className="w-full bg-card text-foreground"
                                value={filters.role}
                                onChange={(event) => show({ role: event.target.value })}
                            >
                                <NativeSelectOption value="">Every role</NativeSelectOption>
                                {Object.entries(ROLE_LABELS).map(([value, label]) => (
                                    <NativeSelectOption key={value} value={value}>
                                        {label}
                                    </NativeSelectOption>
                                ))}
                            </NativeSelect>
                        </label>
                        <label className="flex flex-col gap-1.5 type-small text-muted-foreground">
                            Status
                            <NativeSelect
                                className="w-full bg-card text-foreground"
                                value={filters.status}
                                onChange={(event) => show({ status: event.target.value })}
                            >
                                <NativeSelectOption value="">Every status</NativeSelectOption>
                                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                                    <NativeSelectOption key={value} value={value}>
                                        {label}
                                    </NativeSelectOption>
                                ))}
                            </NativeSelect>
                        </label>
                    </div>
                </div>
                <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                    {status}
                </p>
                {body}
            </div>
            <NewAdministratorDialog
                open={creating}
                onClose={() => setCreating(false)}
                onCreated={(user) => {
                    setCreating(false);
                    setStatus(
                        `${user.name} is an administrator now. They choose a new password when they first sign in.`,
                    );
                }}
            />
        </PageShell>
    );
}
