// Classes, /admin/classes (spec/roles/admin.md §6, T-JM-74): every class in
// CompUGrade, 25 to a page, searched by subject code or name, section or
// professor, and filtered by semester and kind, all in the address (?search=,
// ?semester=, ?kind=, ?page=). Each opens its page with the roster.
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
import { Pager } from "@/features/admin/components/Pager";
import { describeClass } from "@/features/admin/lib/requests";
import { useApiData } from "@/hooks/useApiData";
import { fetchAdminClasses } from "@/services/admin";
import { formatAcademicYear, getSemesterName, SEMESTER_KEYS } from "@/services/semesters";

export function AdminClasses() {
    const [searchParams, setSearchParams] = useSearchParams();
    const filters = {
        search: searchParams.get("search") ?? "",
        semester: searchParams.get("semester") ?? "",
        kind: searchParams.get("kind") ?? "",
        page: Math.max(1, Number(searchParams.get("page")) || 1),
    };
    const [search, setSearch] = useState(filters.search);
    const read = useApiData(["admin", "classes", filters], (signal) =>
        fetchAdminClasses(
            {
                search: filters.search || undefined,
                semester: filters.semester || undefined,
                kind: filters.kind || undefined,
                page: filters.page,
            },
            { signal },
        ),
    );
    const list = read.data;

    function show(changes) {
        const next = { ...filters, page: 1, ...changes };
        const query = {};
        if (next.search.trim()) query.search = next.search.trim();
        if (next.semester) query.semester = next.semester;
        if (next.kind) query.kind = next.kind;
        if (next.page > 1) query.page = String(next.page);
        setSearchParams(query);
    }

    let body;
    if (read.error && !list) {
        body = <LoadError what="The classes" error={read.error} onRetry={read.reload} />;
    } else if (!list) {
        body = (
            <div className="flex flex-col gap-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the classes…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
            </div>
        );
    } else if (list.items.length === 0) {
        body = (
            <EmptyState
                title="No classes match"
                description="Try another code, section or professor, or clear the filters."
            />
        );
    } else {
        body = (
            <>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {list.items.map((item) => (
                        <li key={item.id}>
                            <Link
                                to={`/admin/classes/${item.id}`}
                                className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-foreground no-underline hover:border-primary focus-visible:border-primary"
                            >
                                <span className="flex min-w-0 flex-col gap-0.5">
                                    <span className="type-card-title wrap-anywhere">
                                        {describeClass(item)}
                                    </span>
                                    <span className="type-small wrap-anywhere text-muted-foreground">
                                        {item.subjectName} · {getSemesterName(item.semester)}{" "}
                                        {formatAcademicYear(item.academicYear)} ·{" "}
                                        {item.studentCount}{" "}
                                        {item.studentCount === 1 ? "student" : "students"}
                                    </span>
                                </span>
                                <span className="flex shrink-0 items-center gap-2">
                                    {item.kind === "student" && (
                                        <Badge variant="outline" className="h-auto px-3 py-1">
                                            Student-made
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
                <PageHeading
                    eyebrow="ADMINISTRATION"
                    title="Classes"
                    description="Every class in CompUGrade, professors' and student-made."
                />
                <div className="flex flex-col gap-3 md:flex-row md:items-end">
                    <form
                        role="search"
                        className="flex min-w-0 flex-1 flex-col gap-1.5"
                        onSubmit={(event) => {
                            event.preventDefault();
                            show({ search });
                        }}
                    >
                        <label htmlFor="class-search" className="type-small text-muted-foreground">
                            Code, section or professor
                        </label>
                        <div className="flex gap-3">
                            <Input
                                id="class-search"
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
                            Semester
                            <NativeSelect
                                className="w-full bg-card text-foreground"
                                value={filters.semester}
                                onChange={(event) => show({ semester: event.target.value })}
                            >
                                <NativeSelectOption value="">Every semester</NativeSelectOption>
                                {SEMESTER_KEYS.map((key) => (
                                    <NativeSelectOption key={key} value={key}>
                                        {getSemesterName(key)}
                                    </NativeSelectOption>
                                ))}
                            </NativeSelect>
                        </label>
                        <label className="flex flex-col gap-1.5 type-small text-muted-foreground">
                            Kind
                            <NativeSelect
                                className="w-full bg-card text-foreground"
                                value={filters.kind}
                                onChange={(event) => show({ kind: event.target.value })}
                            >
                                <NativeSelectOption value="">Every class</NativeSelectOption>
                                <NativeSelectOption value="professor">
                                    Professors&apos;
                                </NativeSelectOption>
                                <NativeSelectOption value="student">
                                    Student-made
                                </NativeSelectOption>
                            </NativeSelect>
                        </label>
                    </div>
                </div>
                {body}
            </div>
        </PageShell>
    );
}
