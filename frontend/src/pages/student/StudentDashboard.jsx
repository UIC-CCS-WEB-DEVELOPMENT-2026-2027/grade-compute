import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { PageShell } from "@/components/layout/PageShell";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ClassInvitations } from "@/features/subjects/components/ClassInvitations";
import { EnrolledSubjectsTable } from "@/features/subjects/components/EnrolledSubjectsTable";
import { NextStep } from "@/features/subjects/components/NextStep";
import { ParentRequestNotices } from "@/features/subjects/components/ParentRequestNotices";
import { AllSubjectsHistory } from "@/features/history/components/AllSubjectsHistory";
import { getEnrolledSubjects } from "@/lib/subjects";
import { useApiData } from "@/hooks/useApiData";
import { fetchEnrolments } from "@/services/enrolments";
import { fetchProfile } from "@/services/profile";
import { fetchCurrentSemester, formatAcademicYear, getSemesterName } from "@/services/semesters";

export function StudentDashboard() {
    // The current semester's subjects (the API's default), read again after
    // any write in the app (e.g. a subject is added).
    const enrolmentsRead = useApiData(["enrolments", "current"], (signal) =>
        fetchEnrolments({}, { signal }),
    );
    const semesterRead = useApiData(["semester"], (signal) => fetchCurrentSemester({ signal }), {
        live: false,
    });
    const { data: profile } = useApiData(["profile"], (signal) => fetchProfile({ signal }));
    const enrolments = enrolmentsRead.data;
    const semester = semesterRead.data;
    const subjects = enrolments && getEnrolledSubjects(enrolments);
    // Raised by the next step's and the empty grade history's "Add subject" to
    // open the table's form.
    const [addRequest, setAddRequest] = useState(0);
    const requestAdd = () => setAddRequest((count) => count + 1);

    return (
        <PageShell>
            {/* --- STUDENT OVERVIEW BANNER --- */}
            <div className="mb-9 flex items-center justify-between gap-5 max-sm:mb-7 max-sm:flex-col max-sm:items-start max-sm:gap-3.5">
                <div>
                    <h1 className="m-0 type-page-title text-foreground">Student Overview</h1>
                    <p className="mt-1 type-small text-muted-foreground">
                        Your subjects, progress, and next step.
                    </p>
                </div>

                {semesterRead.isLoading ? (
                    <Skeleton className="h-12 w-56 rounded-lg" />
                ) : (
                    semester && (
                        <Badge
                            variant="outline"
                            className="h-auto min-h-12 gap-1 rounded-lg bg-card px-3 py-2.5 text-foreground"
                        >
                            <span className="text-self-reported-foreground" aria-hidden="true">
                                •
                            </span>
                            <span>{getSemesterName(semester.semester)}</span>
                            <span className="text-input" aria-hidden="true">
                                ·
                            </span>
                            <span>{formatAcademicYear(semester.academicYear)}</span>
                        </Badge>
                    )
                )}
            </div>

            <ServerStartingNotice show={enrolmentsRead.isSlow} className="m-0 mb-4" />

            <ClassInvitations className="mb-8" />
            <ParentRequestNotices className="mb-8" />

            {enrolmentsRead.error && !enrolments ? (
                <LoadError
                    what="Your subjects"
                    error={enrolmentsRead.error}
                    onRetry={enrolmentsRead.reload}
                />
            ) : (
                <>
                    {/* --- YOUR NEXT STEP --- */}
                    {enrolments && (
                        <NextStep
                            enrolments={enrolments}
                            subjects={subjects}
                            onAddSubject={requestAdd}
                            className="mb-8"
                        />
                    )}

                    {/* --- GRADE HISTORY (all subjects, one term) --- */}
                    <AllSubjectsHistory enrolments={enrolments} onAddSubject={requestAdd} />

                    {/* --- ENROLLED SUBJECTS TABLE SECTION --- */}
                    <EnrolledSubjectsTable
                        subjects={subjects}
                        subtitle={
                            semester
                                ? `Your subjects for ${getSemesterName(semester.semester)}, ${formatAcademicYear(semester.academicYear)}.`
                                : "Your subjects for this semester."
                        }
                        enrolments={enrolments}
                        initialSection={profile?.programSection ?? ""}
                        addRequest={addRequest}
                    />
                </>
            )}

            {/* --- RECENT UPDATES SECTION --- no feed yet (F2a); T-1 builds the real one. */}
            <div className="mt-10">
                <div className="mb-5">
                    <h2 className="m-0 type-section-title text-foreground">Recent Updates</h2>
                    <p className="mt-1.5 type-small text-muted-foreground">
                        The latest from your professors.
                    </p>
                </div>
                <EmptyState
                    title="No updates yet"
                    description="Your professors' posted grades will show here."
                />
            </div>
        </PageShell>
    );
}
