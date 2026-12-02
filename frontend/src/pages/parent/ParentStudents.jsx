// The parent's landing page, /parent (spec/roles/parent.md §3, §6). T-JM-62
// adds the page; linking comes with T-JM-76 and the students with T-JM-77.
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { EmptyState } from "@/components/EmptyState";

export function ParentStudents() {
    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading eyebrow="YOUR STUDENTS" title="Students" />
                <EmptyState
                    title="No linked students yet"
                    description="A student shows here once the school approves your link."
                />
            </div>
        </PageShell>
    );
}
