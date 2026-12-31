// Home in Simple view (F29), /student/dashboard: a hello, any class invitations
// and parents' requests, one next step, and a card for each subject of the current semester.
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { NextStepCard } from "@/features/simple-view/components/NextStepCard";
import { SimpleSubjectCard } from "@/features/simple-view/components/SimpleSubjectCard";
import { SimpleSubjectsLoading } from "@/features/simple-view/components/SimpleSubjectsLoading";
import { ClassInvitations } from "@/features/subjects/components/ClassInvitations";
import { ParentRequestNotices } from "@/features/subjects/components/ParentRequestNotices";
import { useApiData } from "@/hooks/useApiData";
import { useSession } from "@/hooks/useSession";
import { getFirstName } from "@/lib/format";
import { getNextStep } from "@/lib/simpleView";
import { fetchEnrolments } from "@/services/enrolments";

export function SimpleHome() {
    const { user } = useSession();
    const read = useApiData(["enrolments", "current"], (signal) => fetchEnrolments({}, { signal }));
    const enrolments = read.data;
    const firstName = getFirstName(user?.name ?? "");

    let body;
    if (read.error && !enrolments) {
        body = <LoadError what="Your subjects" error={read.error} onRetry={read.reload} />;
    } else if (!enrolments) {
        body = <SimpleSubjectsLoading isSlow={read.isSlow} />;
    } else {
        body = (
            <>
                <NextStepCard step={getNextStep(enrolments)} />
                {enrolments.length > 0 && (
                    <section aria-labelledby="home-subjects" className="flex flex-col gap-4">
                        <h2 id="home-subjects" className="m-0 type-section-title text-foreground">
                            My subjects
                        </h2>
                        <ul className="m-0 flex list-none flex-col gap-4 p-0">
                            {enrolments.map((enrolment, index) => (
                                <SimpleSubjectCard
                                    key={enrolment.id}
                                    enrolment={enrolment}
                                    index={index}
                                    as="h3"
                                />
                            ))}
                        </ul>
                    </section>
                )}
            </>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading title={`Hi, ${firstName}!`} />
                <ClassInvitations />
                <ParentRequestNotices />
                {body}
            </div>
        </PageShell>
    );
}
