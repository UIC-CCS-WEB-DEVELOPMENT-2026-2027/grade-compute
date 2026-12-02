// Subjects, /admin/subjects (spec/roles/admin.md §7, T-JM-74): the catalogue of
// subject codes and names, 25 to a page, with a code or name search (?search=,
// ?page=). Edit fixes a code or a name on every class of that subject.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EditSubjectDialog } from "@/features/admin/components/EditSubjectDialog";
import { Pager } from "@/features/admin/components/Pager";
import { useApiData } from "@/hooks/useApiData";
import { fetchAdminSubjects } from "@/services/admin";

export function AdminSubjects() {
    const [searchParams, setSearchParams] = useSearchParams();
    const query = searchParams.get("search") ?? "";
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const [search, setSearch] = useState(query);
    const [editing, setEditing] = useState(null);
    const [status, setStatus] = useState("");
    const read = useApiData(["admin", "subjects", query, page], (signal) =>
        fetchAdminSubjects({ search: query || undefined, page }, { signal }),
    );
    const list = read.data;

    function show(nextSearch, nextPage = 1) {
        const params = {};
        if (nextSearch.trim()) params.search = nextSearch.trim();
        if (nextPage > 1) params.page = String(nextPage);
        setSearchParams(params);
    }

    let body;
    if (read.error && !list) {
        body = <LoadError what="The subjects" error={read.error} onRetry={read.reload} />;
    } else if (!list) {
        body = (
            <div className="flex flex-col gap-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the subjects…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
            </div>
        );
    } else if (list.items.length === 0) {
        body = (
            <EmptyState title="No subjects match" description="Try another subject code or name." />
        );
    } else {
        body = (
            <>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {list.items.map((subject) => (
                        <li
                            key={subject.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
                        >
                            <span className="flex min-w-0 flex-col gap-0.5">
                                <span className="type-card-title wrap-anywhere text-foreground">
                                    {subject.subjectCode} · {subject.subjectName}
                                </span>
                                <span className="type-small text-muted-foreground">
                                    {subject.classCount}{" "}
                                    {subject.classCount === 1 ? "class" : "classes"}
                                </span>
                            </span>
                            <Button
                                variant="outline"
                                onClick={() => setEditing(subject)}
                                aria-label={`Edit ${subject.subjectCode} ${subject.subjectName}`}
                            >
                                Edit
                            </Button>
                        </li>
                    ))}
                </ul>
                <Pager
                    page={list.page}
                    lastPage={list.lastPage}
                    total={list.total}
                    onPage={(next) => show(query, next)}
                />
            </>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading
                    eyebrow="ADMINISTRATION"
                    title="Subjects"
                    description="The subject codes and names every class uses."
                />
                <form
                    role="search"
                    className="flex max-w-xl flex-col gap-1.5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        show(search);
                    }}
                >
                    <label htmlFor="subject-search" className="type-small text-muted-foreground">
                        Code or name
                    </label>
                    <div className="flex gap-3">
                        <Input
                            id="subject-search"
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
                <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                    {status}
                </p>
                {body}
            </div>
            <EditSubjectDialog
                subject={editing}
                onClose={() => setEditing(null)}
                onSaved={(subject) => {
                    setEditing(null);
                    setStatus(`Saved ${subject.subjectCode} ${subject.subjectName}.`);
                }}
            />
        </PageShell>
    );
}
