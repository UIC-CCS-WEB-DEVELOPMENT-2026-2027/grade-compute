// The professor's landing page, /professor/classes (spec/roles/professor.md
// §2, §13). T-JM-62 adds the page; the classes come with T-JM-65.
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { EmptyState } from "@/components/EmptyState";

export function ProfessorClasses() {
    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading eyebrow="YOUR TEACHING" title="Classes" />
                <EmptyState
                    title="No classes yet"
                    description="Your classes for this semester show here."
                />
            </div>
        </PageShell>
    );
}
