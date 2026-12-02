// The parent's landing page, /parent (spec/roles/parent.md §2, §3, §6): the
// linked students, the requests that aren't approved, and "Link a student"
// with the parent's own variant (T-JM-76).
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { LinkStudentForm } from "@/features/parent/components/LinkStudentForm";
import { ParentRequests } from "@/features/parent/components/ParentRequests";
import { useApiData } from "@/hooks/useApiData";
import { useSession } from "@/hooks/useSession";
import { fetchParentLinks } from "@/services/profile";

export function ParentStudents() {
    const { user } = useSession();
    const read = useApiData(["parent-links"], (signal) => fetchParentLinks({ signal }));
    const links = read.data;

    let students;
    if (read.error && !links) {
        students = <LoadError what="Your students" error={read.error} onRetry={read.reload} />;
    } else if (!links) {
        students = (
            <div aria-busy="true" className="flex flex-col gap-3">
                <span role="status" className="sr-only">
                    Loading your students…
                </span>
                <ServerStartingNotice show={read.isSlow} className="m-0" />
                <Skeleton className="h-24 w-full rounded-xl" />
            </div>
        );
    } else {
        const linked = links.filter((link) => link.status === "approved");
        students =
            linked.length === 0 ? (
                <EmptyState
                    title="No linked students yet"
                    description="A student shows here once the school approves your link."
                />
            ) : (
                <ul className="m-0 grid list-none gap-4 p-0 lg:grid-cols-2">
                    {linked.map((link) => (
                        <li
                            key={link.id}
                            className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-card p-4"
                        >
                            <div className="flex min-w-0 flex-col">
                                <span className="type-body font-semibold wrap-anywhere text-foreground">
                                    {link.student.name}
                                </span>
                                <span className="type-small text-muted-foreground">
                                    {link.student.programSection ?? "No section yet"}
                                </span>
                            </div>
                            <Badge variant="secondary" className="h-auto px-3 py-1">
                                {link.relationship}
                            </Badge>
                        </li>
                    ))}
                </ul>
            );
    }

    const requests = links?.filter((link) => link.status !== "approved") ?? [];

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading eyebrow="YOUR STUDENTS" title="Students" />
                <section aria-label="Linked students" className="flex flex-col gap-4">
                    {students}
                </section>
                {requests.length > 0 && <ParentRequests requests={requests} />}
                {user?.linkVariant && <LinkStudentForm variant={user.linkVariant} />}
            </div>
        </PageShell>
    );
}
