// The administrator's landing page, /admin (spec/roles/admin.md §2, §11).
// T-JM-62 adds the page; the counts come with T-JM-71.
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { EmptyState } from "@/components/EmptyState";

export function AdminOverview() {
    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading eyebrow="ADMINISTRATION" title="Overview" />
                <EmptyState
                    title="Nothing to review yet"
                    description="Professor approvals, verification requests and parent link requests show here."
                />
            </div>
        </PageShell>
    );
}
