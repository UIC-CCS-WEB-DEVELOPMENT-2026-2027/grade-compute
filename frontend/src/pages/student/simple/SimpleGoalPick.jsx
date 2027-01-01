// My Goal's first step in Simple view (F29), /student/goal: which subject. It
// lists the current semester's subjects that can still be planned.
import { Link } from "react-router-dom";
import { BookOpenIcon, ChevronRightIcon, PlusIcon } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { SimpleSubjectsLoading } from "@/features/simple-view/components/SimpleSubjectsLoading";
import { useApiData } from "@/hooks/useApiData";
import { canPlan } from "@/lib/gradeStatus";
import { cn } from "@/lib/utils";
import { fetchEnrolments } from "@/services/enrolments";

const MY_SUBJECTS = "/student/subject";

export function SimpleGoalPick() {
    const read = useApiData(["enrolments", "current"], (signal) => fetchEnrolments({}, { signal }));
    const enrolments = read.data;
    const subjects = enrolments?.filter((enrolment) => canPlan(enrolment));

    let body;
    if (read.error && !enrolments) {
        body = <LoadError what="Your subjects" error={read.error} onRetry={read.reload} />;
    } else if (!enrolments) {
        body = <SimpleSubjectsLoading isSlow={read.isSlow} />;
    } else if (enrolments.length === 0) {
        body = (
            <EmptyState
                title="No subjects yet"
                description="Add your first subject, then plan your goal."
                actions={
                    <Link
                        to={`${MY_SUBJECTS}?add=subject`}
                        className={cn(buttonVariants(), "no-underline")}
                    >
                        <PlusIcon data-icon="inline-start" aria-hidden="true" />
                        Add a subject
                    </Link>
                }
            />
        );
    } else if (subjects.length === 0) {
        body = (
            <EmptyState
                title="No subject to plan right now"
                description="You can plan a goal while your teacher is still adding scores."
                actions={
                    <Link to={MY_SUBJECTS} className={cn(buttonVariants(), "no-underline")}>
                        <BookOpenIcon data-icon="inline-start" aria-hidden="true" />
                        See my subjects
                    </Link>
                }
            />
        );
    } else {
        body = (
            <ul className="m-0 flex list-none flex-col gap-4 p-0">
                {subjects.map(({ id, class: { subjectName } }) => (
                    <li key={id}>
                        <Link
                            to={`${MY_SUBJECTS}/${id}/sandbox`}
                            className="flex items-center gap-4 rounded-xl border border-border bg-card p-5 text-foreground no-underline shadow-card outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring"
                        >
                            <span
                                aria-hidden="true"
                                className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary"
                            >
                                <BookOpenIcon className="size-6" />
                            </span>
                            <span className="min-w-0 flex-1 type-section-title wrap-anywhere">
                                {subjectName}
                            </span>
                            <ChevronRightIcon
                                aria-hidden="true"
                                className="size-6 shrink-0 text-primary"
                            />
                        </Link>
                    </li>
                ))}
            </ul>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading
                    title="Which subject?"
                    description="Pick one subject to plan your goal."
                />
                {body}
            </div>
        </PageShell>
    );
}
