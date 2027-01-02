import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { PageShell } from "@/components/layout/PageShell";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { ClassInvitations } from "@/features/subjects/components/ClassInvitations";
import { EnrolledSubjectsTable } from "@/features/subjects/components/EnrolledSubjectsTable";
import { ParentRequestNotices } from "@/features/subjects/components/ParentRequestNotices";
import { getEnrolledSubjects } from "@/lib/subjects";
import { useApiData } from "@/hooks/useApiData";
import { fetchEnrolments } from "@/services/enrolments";
import { fetchProfile } from "@/services/profile";
import {
    fetchStudentSemesters,
    formatAcademicYear,
    getSemesterName,
    parseSemesterId,
    toSemesterId,
} from "@/services/semesters";

export function SubjectMenu() {
    const [searchParams, setSearchParams] = useSearchParams();
    // The semesters to choose from: the current one, then the student's others
    // (F27).
    const semestersRead = useApiData(["semesters"], (signal) => fetchStudentSemesters({ signal }));
    const semesters = semestersRead.data ?? [];
    const currentSemester = semesters.find((semester) => semester.isCurrent);
    // ?semester=second-2025-2026, or the current semester without it. Until the
    // list arrives the address is trusted, so a past semester opens at once.
    const requested = parseSemesterId(searchParams.get("semester"));
    const requestedId = requested && toSemesterId(requested);
    const isKnown =
        !semestersRead.data ||
        semesters.some((semester) => !semester.isCurrent && toSemesterId(semester) === requestedId);
    const chosenSemester = requested && isKnown ? requested : null;
    const enrolmentsRead = useApiData(
        ["enrolments", chosenSemester ? requestedId : "current"],
        (signal) => fetchEnrolments(chosenSemester ?? {}, { signal }),
    );
    function chooseSemester(semester) {
        const isCurrent =
            currentSemester && toSemesterId(semester) === toSemesterId(currentSemester);
        setSearchParams(isCurrent ? {} : { semester: toSemesterId(semester) }, { replace: true });
    }
    const { data: profile } = useApiData(["profile"], (signal) => fetchProfile({ signal }));

    // "Add subject" elsewhere (the sidebar, the sandbox picker) links here with
    // ?add=subject: each such visit opens the form once, then the query goes.
    const location = useLocation();
    const addRequested = searchParams.get("add") === "subject";
    const [addRequest, setAddRequest] = useState(0);
    const [seenKey, setSeenKey] = useState(null);
    if (addRequested && location.key !== seenKey) {
        setSeenKey(location.key);
        setAddRequest((count) => count + 1);
    }
    useEffect(() => {
        if (addRequested) setSearchParams({}, { replace: true });
    }, [addRequested, setSearchParams]);

    const selectedSemester = chosenSemester ?? currentSemester;
    const semesterName = selectedSemester && getSemesterName(selectedSemester.semester);
    const academicYear = selectedSemester && formatAcademicYear(selectedSemester.academicYear);
    const enrolments = enrolmentsRead.data;

    return (
        <PageShell>
            <header className="mb-9 flex items-center justify-between gap-5 max-sm:mb-7 max-sm:flex-col max-sm:items-start max-sm:gap-3.5">
                <div>
                    <h1 className="m-0 type-page-title text-foreground">My Subjects</h1>
                    <p className="mt-1 type-small text-muted-foreground">
                        Your subjects, progress, and next step.
                    </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                    <span className="type-caption text-primary" aria-hidden="true">
                        ●
                    </span>
                    {semestersRead.isLoading ? (
                        <Skeleton className="h-control w-56" />
                    ) : (
                        <NativeSelect
                            value={selectedSemester ? toSemesterId(selectedSemester) : ""}
                            onChange={(event) =>
                                chooseSemester(parseSemesterId(event.target.value))
                            }
                            aria-label="View subjects by semester"
                            className="bg-card"
                            disabled={!currentSemester}
                        >
                            {semesters.map((semester) => (
                                <NativeSelectOption
                                    key={toSemesterId(semester)}
                                    value={toSemesterId(semester)}
                                >
                                    {getSemesterName(semester.semester)} ·{" "}
                                    {formatAcademicYear(semester.academicYear)}
                                </NativeSelectOption>
                            ))}
                        </NativeSelect>
                    )}
                </div>
            </header>

            <ServerStartingNotice show={enrolmentsRead.isSlow} className="m-0 mb-4" />

            <ClassInvitations onJoined={(enrolment) => chooseSemester(enrolment.class)} />
            <ParentRequestNotices className="mb-8" />

            {enrolmentsRead.error && !enrolments ? (
                <LoadError
                    what="Your subjects"
                    error={enrolmentsRead.error}
                    onRetry={enrolmentsRead.reload}
                />
            ) : (
                <EnrolledSubjectsTable
                    subjects={enrolments && getEnrolledSubjects(enrolments)}
                    subtitle={
                        selectedSemester
                            ? `Your subjects for ${semesterName}, ${academicYear}.`
                            : "Your subjects for this semester."
                    }
                    enrolments={enrolments}
                    initialSection={profile?.programSection ?? ""}
                    addRequest={addRequest}
                    semesterLabel={selectedSemester ? `${semesterName} ${academicYear}` : undefined}
                    canAdd={!chosenSemester}
                    // A class can be joined after its semester, so show the
                    // semester the new subject is in.
                    onSubjectAdded={(enrolment) => chooseSemester(enrolment.class)}
                />
            )}
        </PageShell>
    );
}
