import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { PageShell } from "@/components/layout/PageShell";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { EnrolledSubjectsTable } from "@/features/subjects/components/EnrolledSubjectsTable";
import { VerificationRequests } from "@/features/subjects/components/VerificationRequests";
import { getEnrolledSubjects } from "@/lib/subjects";
import { useApiData } from "@/hooks/useApiData";
import { fetchEnrolments } from "@/services/enrolments";
import { fetchProfile } from "@/services/profile";
import {
    SEMESTER_KEYS,
    fetchCurrentSemester,
    formatAcademicYear,
    getSemesterName,
    parseSemesterId,
    toSemesterId,
} from "@/services/semesters";

// The current academic year's semesters. Only the current one can be chosen
// (F3); the API works it out in Manila time.
function getSemesterOptions(current) {
    return SEMESTER_KEYS.map((semester) => ({
        id: toSemesterId({ semester, academicYear: current.academicYear }),
        name: getSemesterName(semester),
        academicYear: formatAcademicYear(current.academicYear),
        isCurrent: semester === current.semester,
    }));
}

export function SubjectMenu() {
    const semesterRead = useApiData(["semester"], (signal) => fetchCurrentSemester({ signal }), {
        live: false,
    });
    const currentSemester = semesterRead.data;
    // null: the current semester, read without waiting for its name.
    const [chosenSemesterId, setChosenSemesterId] = useState(null);
    const chosenSemester = parseSemesterId(chosenSemesterId);
    const enrolmentsRead = useApiData(["enrolments", chosenSemesterId ?? "current"], (signal) =>
        fetchEnrolments(chosenSemester ?? {}, { signal }),
    );
    const { data: profile } = useApiData(["profile"], (signal) => fetchProfile({ signal }));

    // "Add subject" elsewhere (the sidebar, the sandbox picker) links here with
    // ?add=subject: each such visit opens the form once, then the query goes.
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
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

    const options = currentSemester ? getSemesterOptions(currentSemester) : [];
    const selectedId =
        chosenSemesterId ?? (currentSemester ? toSemesterId(currentSemester) : undefined);
    const selectedSemester = options.find((option) => option.id === selectedId);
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
                <div className="flex items-center gap-1.5">
                    <span className="type-caption text-primary" aria-hidden="true">
                        ●
                    </span>
                    {semesterRead.isLoading ? (
                        <Skeleton className="h-control w-56" />
                    ) : (
                        <NativeSelect
                            value={selectedId ?? ""}
                            onChange={(event) =>
                                setChosenSemesterId(
                                    event.target.value === toSemesterId(currentSemester)
                                        ? null
                                        : event.target.value,
                                )
                            }
                            aria-label="View subjects by semester"
                            className="bg-card"
                            disabled={!currentSemester}
                        >
                            {options.map((option) => (
                                <NativeSelectOption
                                    key={option.id}
                                    value={option.id}
                                    disabled={!option.isCurrent}
                                >
                                    {option.name} · {option.academicYear}
                                </NativeSelectOption>
                            ))}
                        </NativeSelect>
                    )}
                </div>
            </header>

            <ServerStartingNotice show={enrolmentsRead.isSlow} className="m-0 mb-4" />

            {enrolmentsRead.error && !enrolments ? (
                <LoadError
                    what="Your subjects"
                    error={enrolmentsRead.error}
                    onRetry={enrolmentsRead.reload}
                />
            ) : (
                <>
                    <VerificationRequests enrolments={enrolments} />
                    <EnrolledSubjectsTable
                        subjects={enrolments && getEnrolledSubjects(enrolments)}
                        subtitle={
                            selectedSemester
                                ? `Your subjects for ${selectedSemester.name}, ${selectedSemester.academicYear}.`
                                : "Your subjects for this semester."
                        }
                        enrolments={enrolments}
                        initialSection={profile?.programSection ?? ""}
                        addRequest={addRequest}
                        semesterLabel={
                            selectedSemester
                                ? `${selectedSemester.name} ${selectedSemester.academicYear}`
                                : undefined
                        }
                        // New subjects go into the current semester, so show it.
                        onSubjectAdded={() => setChosenSemesterId(null)}
                    />
                </>
            )}
        </PageShell>
    );
}
