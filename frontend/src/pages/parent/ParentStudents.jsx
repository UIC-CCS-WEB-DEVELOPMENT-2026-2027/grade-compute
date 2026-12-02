// The parent's landing page, /parent (spec/roles/parent.md §2, §3, §6): a
// card for each linked student with their official subjects this semester
// (T-JM-77), the requests that aren't approved, and "Link a student" with the
// parent's own variant (T-JM-76).
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { LinkStudentForm } from "@/features/parent/components/LinkStudentForm";
import { LinkedStudentCard } from "@/features/parent/components/LinkedStudentCard";
import { ParentRequests } from "@/features/parent/components/ParentRequests";
import { RemoveLinkDialog } from "@/features/parent/components/RemoveLinkDialog";
import { useApiData } from "@/hooks/useApiData";
import { useSession } from "@/hooks/useSession";
import { fetchParentLinks } from "@/services/profile";
import { fetchCurrentSemester } from "@/services/semesters";

export function ParentStudents() {
    const { user } = useSession();
    const read = useApiData(["parent-links"], (signal) => fetchParentLinks({ signal }));
    const links = read.data;
    const semester = useApiData(["semester"], (signal) => fetchCurrentSemester({ signal })).data;
    const [toRemove, setToRemove] = useState(null);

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
                <ul className="m-0 grid list-none gap-4 p-0 xl:grid-cols-2">
                    {linked.map((link) => (
                        <li key={link.id} className="min-w-0">
                            <LinkedStudentCard
                                link={link}
                                semester={semester ?? null}
                                onRemove={setToRemove}
                            />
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
                <RemoveLinkDialog link={toRemove} onClose={() => setToRemove(null)} />
            </div>
        </PageShell>
    );
}
