import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { PageShell } from "@/components/layout/PageShell";
import { Badge } from "@/components/ui/badge";
import { EnrolledSubjectsTable } from "@/features/subjects/components/EnrolledSubjectsTable";
import { AllSubjectsHistory } from "@/features/history/components/AllSubjectsHistory";
import { getActiveStudentId } from "@/services/session";
import { getCurrentSemester, getEnrolledSubjects } from "@/lib/subjects";
import { useDb } from "@/hooks/useDb";

export function StudentDashboard() {
    // Live, so it refreshes when any page saves the database (e.g. a subject is added).
    const [dbData] = useDb();
    const studentId = getActiveStudentId(dbData);
    const semester = getCurrentSemester();
    const student = dbData?.users?.find((user) => user.id === studentId);
    // The dashboard shows the current semester's subjects.
    const subjects = getEnrolledSubjects(dbData, studentId, semester.id);
    // Raised by the empty grade history's "Add subject" to open the table's form.
    const [addRequest, setAddRequest] = useState(0);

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

                <Badge
                    variant="outline"
                    className="h-auto min-h-12 gap-1 rounded-lg bg-card px-3 py-2.5 text-foreground"
                >
                    <span className="text-self-reported-foreground" aria-hidden="true">
                        •
                    </span>
                    <span>{semester.semester}</span>
                    <span className="text-input" aria-hidden="true">
                        ·
                    </span>
                    <span>{semester.academicYear}</span>
                </Badge>
            </div>

            {/* --- GRADE HISTORY (all subjects, one term) --- */}
            <AllSubjectsHistory
                db={dbData}
                studentId={studentId}
                semesterId={semester.id}
                onAddSubject={() => setAddRequest((count) => count + 1)}
            />

            {/* --- ENROLLED SUBJECTS TABLE SECTION --- */}
            <EnrolledSubjectsTable
                subjects={subjects}
                subtitle={`Your subjects for ${semester.semester}, ${semester.academicYear}.`}
                studentId={studentId}
                initialSection={student?.programSection ?? ""}
                addRequest={addRequest}
            />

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
