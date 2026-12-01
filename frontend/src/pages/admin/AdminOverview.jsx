// The administrator's landing page, /admin (spec/roles/admin.md §2, T-JM-71):
// what waits for them, and the accounts by role, each with a link.
import { Link } from "react-router-dom";
import { ChevronRightIcon } from "lucide-react";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApiData } from "@/hooks/useApiData";
import { fetchAdminSummary } from "@/services/admin";

const WAITING = [
    ["waitingProfessors", "Professors waiting for approval", "/admin/professors"],
    ["waitingRequests", "Verification requests waiting", "/admin/requests"],
    ["waitingParentLinks", "Parent link requests waiting", "/admin/parent-links"],
];
const ROLES = [
    ["student", "Students"],
    ["professor", "Professors"],
    ["admin", "Administrators"],
    ["parent", "Parents"],
];

function CountLink({ to, count, label }) {
    return (
        <Link
            to={to}
            className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-foreground no-underline hover:border-primary focus-visible:border-primary"
        >
            <span className="flex flex-col gap-0.5">
                <span className="type-section-title tabular-nums">{count}</span>
                <span className="type-small text-muted-foreground">{label}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
        </Link>
    );
}

export function AdminOverview() {
    const read = useApiData(["admin", "summary"], (signal) => fetchAdminSummary({ signal }));
    const summary = read.data;

    let body;
    if (read.error && !summary) {
        body = <LoadError what="The overview" error={read.error} onRetry={read.reload} />;
    } else if (!summary) {
        body = (
            <div className="grid gap-3 sm:grid-cols-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the overview…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
                <Skeleton className="h-24" />
            </div>
        );
    } else {
        body = (
            <>
                <section className="flex flex-col gap-3" aria-labelledby="waiting-title">
                    <h2 id="waiting-title" className="m-0 type-card-title text-foreground">
                        Waiting for you
                    </h2>
                    <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
                        {WAITING.map(([key, label, to]) => (
                            <li key={key}>
                                <CountLink to={to} count={summary[key]} label={label} />
                            </li>
                        ))}
                    </ul>
                </section>
                <Card>
                    <CardContent className="flex flex-col gap-3">
                        <h2 className="m-0 type-card-title text-foreground">Accounts by role</h2>
                        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
                            {ROLES.map(([role, label]) => (
                                <li key={role}>
                                    <CountLink
                                        to={`/admin/accounts?role=${role}`}
                                        count={summary.accountsByRole?.[role] ?? 0}
                                        label={label}
                                    />
                                </li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>
            </>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading
                    eyebrow="ADMINISTRATION"
                    title="Overview"
                    description="What waits for you, and CompUGrade's accounts."
                />
                {body}
            </div>
        </PageShell>
    );
}
