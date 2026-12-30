// My Subjects in Simple view (F29), /student/subject: a card for each subject,
// older subjects (?semester=), and adding one (?add=subject), one at a time.
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { HistoryIcon, PlusIcon } from "lucide-react";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { Button, buttonVariants } from "@/components/ui/button";
import { SimpleAddSubject } from "@/features/simple-view/components/SimpleAddSubject";
import { SimpleSubjectCard } from "@/features/simple-view/components/SimpleSubjectCard";
import { SimpleSubjectsLoading } from "@/features/simple-view/components/SimpleSubjectsLoading";
import { ClassInvitations } from "@/features/subjects/components/ClassInvitations";
import { ParentRequestNotices } from "@/features/subjects/components/ParentRequestNotices";
import { RemoveSubjectDialog } from "@/features/subjects/components/RemoveSubjectDialog";
import { useApiData } from "@/hooks/useApiData";
import { cn } from "@/lib/utils";
import { fetchEnrolments } from "@/services/enrolments";
import { fetchProfile } from "@/services/profile";
import {
    fetchStudentSemesters,
    formatAcademicYear,
    getSemesterName,
    parseSemesterId,
    toSemesterId,
} from "@/services/semesters";

const HERE = "/student/subject";
const nameSemester = (semester) =>
    `${getSemesterName(semester.semester)} ${formatAcademicYear(semester.academicYear)}`;

export function SimpleSubjects() {
    const [searchParams, setSearchParams] = useSearchParams();
    const semestersRead = useApiData(["semesters"], (signal) => fetchStudentSemesters({ signal }));
    const semesters = semestersRead.data ?? [];
    const older = semesters.filter((semester) => !semester.isCurrent);
    // The semester of a class just joined, which the list may not have yet.
    const [joinedId, setJoinedId] = useState(null);
    // ?semester=: one of the older ones. Until the list arrives the address is
    // trusted, as in Standard, so a past semester opens at once.
    const requested = parseSemesterId(searchParams.get("semester"));
    const requestedId = requested && toSemesterId(requested);
    const isKnown =
        !semestersRead.data ||
        requestedId === joinedId ||
        older.some((semester) => toSemesterId(semester) === requestedId);
    const past = requested && isKnown ? requested : null;
    const read = useApiData(["enrolments", past ? requestedId : "current"], (signal) =>
        fetchEnrolments(past ?? {}, { signal }),
    );
    const { data: profile } = useApiData(["profile"], (signal) => fetchProfile({ signal }));
    const enrolments = read.data;
    const isAdding = !past && searchParams.get("add") === "subject";

    const [showsOlder, setShowsOlder] = useState(false);
    // The subject stays set while the confirmation closes.
    const [toRemove, setToRemove] = useState(null);
    const [isRemoveOpen, setIsRemoveOpen] = useState(false);

    // A class can be joined after its semester, so show the one it is in.
    function handleAdded(enrolment) {
        const id = toSemesterId(enrolment.class);
        const current = semesters.find((semester) => semester.isCurrent);
        const isCurrent = current && toSemesterId(current) === id;
        // Without the list yet, it decides once it's there.
        if (current && !isCurrent) setJoinedId(id);
        setSearchParams(isCurrent ? {} : { semester: id }, { replace: true });
    }

    let body;
    if (isAdding) {
        body = (
            <SimpleAddSubject
                enrolments={enrolments}
                initialSection={profile?.programSection ?? ""}
                onAdded={handleAdded}
                onCancel={() => setSearchParams({}, { replace: true })}
            />
        );
    } else if (read.error && !enrolments) {
        body = <LoadError what="Your subjects" error={read.error} onRetry={read.reload} />;
    } else if (!enrolments) {
        body = <SimpleSubjectsLoading isSlow={read.isSlow} />;
    } else if (enrolments.length === 0) {
        body = (
            <EmptyState
                title="No subjects yet"
                description="Add your first subject to see your grades here."
            />
        );
    } else {
        body = (
            <ul className="m-0 flex list-none flex-col gap-4 p-0">
                {enrolments.map((enrolment, index) => (
                    <SimpleSubjectCard
                        key={enrolment.id}
                        enrolment={enrolment}
                        index={index}
                        onRemove={(subject) => {
                            setToRemove(subject);
                            setIsRemoveOpen(true);
                        }}
                    />
                ))}
            </ul>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                {past && (
                    <BackLink to={HERE} className="self-start">
                        Back to this semester
                    </BackLink>
                )}
                <PageHeading
                    title="My Subjects"
                    description={past ? nameSemester(past) : undefined}
                    actions={
                        !past &&
                        !isAdding && (
                            <Link
                                to={`${HERE}?add=subject`}
                                className={cn(buttonVariants(), "no-underline")}
                            >
                                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                                Add a subject
                            </Link>
                        )
                    }
                />
                {!past && !isAdding && <ClassInvitations onJoined={handleAdded} />}
                {!past && !isAdding && <ParentRequestNotices />}
                {body}
                {!past && !isAdding && older.length > 0 && (
                    <section className="flex flex-col items-start gap-3">
                        <Button
                            variant="outline"
                            aria-expanded={showsOlder}
                            aria-controls="older-semesters"
                            onClick={() => setShowsOlder(!showsOlder)}
                        >
                            <HistoryIcon data-icon="inline-start" aria-hidden="true" />
                            See older subjects
                        </Button>
                        {showsOlder && (
                            <ul
                                id="older-semesters"
                                className="m-0 flex list-none flex-col items-start gap-1 p-0"
                            >
                                {older.map((semester) => (
                                    <li key={toSemesterId(semester)}>
                                        <Link
                                            to={`${HERE}?semester=${toSemesterId(semester)}`}
                                            className="inline-flex min-h-control items-center type-body font-semibold text-primary"
                                        >
                                            {nameSemester(semester)}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}
            </div>
            <RemoveSubjectDialog
                subject={toRemove}
                open={isRemoveOpen}
                onOpenChange={setIsRemoveOpen}
                onRemoved={() => {}}
            />
        </PageShell>
    );
}
