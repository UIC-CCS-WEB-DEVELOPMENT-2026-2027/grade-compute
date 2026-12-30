// One linked student's official subjects, /parent/students/:studentId
// (spec/roles/parent.md §4, T-JM-77): a semester picker (?semester=), the
// subjects with their official grade and status, and one subject
// read-only (?subject=, ?term=). A student who isn't linked, or a subject
// that isn't theirs, says so with a way back.
import { Link, useParams, useSearchParams } from "react-router-dom";
import { buttonVariants } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { BackLink } from "@/components/BackLink";
import { DotBadge } from "@/components/DotBadge";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { ProfessorContact } from "@/components/ProfessorContact";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { GradeStatusBadge } from "@/components/GradeStatusBadge";
import { GradeStageBadge } from "@/features/parent/components/GradeStageBadge";
import { HiddenGrades } from "@/features/parent/components/HiddenGrades";
import { OfficialSubjectView } from "@/features/parent/components/OfficialSubjectView";
import {
    getOfficialSubjects,
    getPortalSemesters,
    isGradesHidden,
} from "@/features/parent/lib/portal";
import { useApiData } from "@/hooks/useApiData";
import { formatGrade } from "@/lib/format";
import { RULE_PROBLEM_SHORT } from "@/lib/rules";
import { getSubjectColor } from "@/lib/subjects";
import { cn } from "@/lib/utils";
import { fetchStudentSubjects } from "@/services/parent";
import { fetchParentLinks } from "@/services/profile";
import { fetchCurrentSemester, toSemesterId } from "@/services/semesters";

function Loading({ what, isSlow }) {
    return (
        <div aria-busy="true" className="flex flex-col gap-3">
            <span role="status" className="sr-only">
                Loading {what}…
            </span>
            <ServerStartingNotice show={isSlow} className="m-0 empty:-mt-3" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
        </div>
    );
}

function StudentNotAvailable() {
    return (
        <EmptyState
            title="This student isn't available"
            description="The link may have been removed, or it isn't approved yet."
            actions={
                <Link to="/parent" className={cn(buttonVariants(), "no-underline")}>
                    Back to Students
                </Link>
            }
        />
    );
}

export function ParentStudent() {
    const { studentId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const linksRead = useApiData(["parent-links"], (signal) => fetchParentLinks({ signal }));
    const semesterRead = useApiData(["semester"], (signal) => fetchCurrentSemester({ signal }));
    const current = semesterRead.data;
    const choices = current ? getPortalSemesters(current) : [];
    const chosen = choices.find((choice) => choice.id === searchParams.get("semester"));
    const semester = chosen ?? (current ? { ...current, id: toSemesterId(current) } : null);
    const semesterLabel =
        chosen?.label ?? choices.find((choice) => choice.id === semester?.id)?.label ?? "";
    const subjectsRead = useApiData(
        semester
            ? ["parent", "students", studentId, semester.semester, semester.academicYear]
            : null,
        (signal) =>
            fetchStudentSubjects(
                studentId,
                { semester: semester.semester, academicYear: semester.academicYear },
                { signal },
            ),
    );

    const link = linksRead.data?.find(
        (item) => item.status === "approved" && String(item.student.id) === studentId,
    );
    const notLinked = (linksRead.data && !link) || subjectsRead.error?.response?.status === 404;
    const subjectId = searchParams.get("subject");
    const studentPath = `/parent/students/${studentId}`;
    const listPath = chosen ? `${studentPath}?semester=${chosen.id}` : studentPath;

    function showParams(changes) {
        const next = new URLSearchParams(searchParams);
        for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
        }
        setSearchParams(next);
    }

    let body;
    if (notLinked) {
        body = <StudentNotAvailable />;
    } else if (linksRead.error && !linksRead.data) {
        body = (
            <LoadError what="Your students" error={linksRead.error} onRetry={linksRead.reload} />
        );
    } else if (semesterRead.error && !current) {
        body = (
            <LoadError
                what="The semester"
                error={semesterRead.error}
                onRetry={semesterRead.reload}
            />
        );
    } else if (isGradesHidden(subjectsRead.error)) {
        body = <HiddenGrades error={subjectsRead.error} />;
    } else if (subjectsRead.error && !subjectsRead.data) {
        body = (
            <LoadError
                what={`${link?.student.name ?? "The student"}'s subjects`}
                error={subjectsRead.error}
                onRetry={subjectsRead.reload}
            />
        );
    } else if (!subjectsRead.data || !linksRead.data) {
        body = (
            <Loading
                what="the student's subjects"
                isSlow={subjectsRead.isSlow || linksRead.isSlow || semesterRead.isSlow}
            />
        );
    } else if (subjectId) {
        const enrolment = subjectsRead.data.find((item) => String(item.id) === subjectId);
        body = enrolment ? (
            <OfficialSubjectView
                enrolment={enrolment}
                term={searchParams.get("term")}
                onTermChange={(term) => showParams({ term })}
                semesterLabel={semesterLabel}
            />
        ) : (
            <EmptyState
                title="This subject isn't available"
                description="It isn't one of the student's official subjects in this semester."
            />
        );
    } else {
        const subjects = getOfficialSubjects(subjectsRead.data);
        body =
            subjects.length === 0 ? (
                <EmptyState
                    title={`No official subjects in ${semesterLabel}`}
                    description="Subjects show here once the student is in their professors' classes."
                />
            ) : (
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {subjects.map((subject, index) => (
                        <li
                            key={subject.id}
                            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-5 shadow-card"
                        >
                            <span className="flex min-w-0 flex-1 basis-60 items-stretch gap-3">
                                <span
                                    aria-hidden="true"
                                    className="w-1 shrink-0 rounded-full bg-(--subject-color)"
                                    style={{ "--subject-color": getSubjectColor(index) }}
                                />
                                <span className="flex min-w-0 flex-col gap-0.5">
                                    <span className="type-card-title wrap-anywhere text-foreground">
                                        {subject.code} {subject.name}
                                    </span>
                                    <span className="type-small wrap-anywhere text-muted-foreground">
                                        {subject.professor} · {subject.section}
                                    </span>
                                    <ProfessorContact of={subject} isShort />
                                </span>
                            </span>
                            <span className="flex flex-wrap items-center gap-3">
                                <span className="flex flex-col">
                                    <span className="type-section-title tabular-nums text-foreground">
                                        {formatGrade(subject.finalGrade, { decimals: 1 })}
                                    </span>
                                    {!subject.ruleProblem && (
                                        <span className="type-small text-muted-foreground">
                                            {subject.gradeLabel}
                                        </span>
                                    )}
                                </span>
                                {subject.ruleProblem ? (
                                    <DotBadge tone="warning">{RULE_PROBLEM_SHORT}</DotBadge>
                                ) : (
                                    <GradeStatusBadge status={subject.status} />
                                )}
                                <GradeStageBadge stage={subject.stage} />
                                <Link
                                    to={`${studentPath}?${new URLSearchParams({
                                        ...(chosen ? { semester: chosen.id } : {}),
                                        subject: String(subject.id),
                                    })}`}
                                    aria-label={`View grades for ${subject.code}`}
                                    className={cn(
                                        buttonVariants({ variant: "outline" }),
                                        "no-underline",
                                    )}
                                >
                                    View grades
                                </Link>
                            </span>
                        </li>
                    ))}
                </ul>
            );
    }

    const description = link
        ? `${link.student.programSection ?? "No section yet"} · your ${link.relationship.toLowerCase()}`
        : undefined;

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                {subjectId && !notLinked ? (
                    <BackLink to={listPath} className="self-start">
                        All subjects
                    </BackLink>
                ) : (
                    <BackLink to="/parent" className="self-start">
                        All students
                    </BackLink>
                )}
                {notLinked ? (
                    body
                ) : (
                    <>
                        <PageHeading
                            eyebrow="YOUR STUDENTS"
                            title={link?.student.name ?? "Student"}
                            description={description}
                            actions={
                                !subjectId && current ? (
                                    <label className="flex flex-col gap-1.5 type-small text-muted-foreground">
                                        Semester
                                        <NativeSelect
                                            className="bg-card text-foreground"
                                            value={semester.id}
                                            onChange={(event) =>
                                                showParams({
                                                    semester:
                                                        event.target.value === toSemesterId(current)
                                                            ? null
                                                            : event.target.value,
                                                })
                                            }
                                        >
                                            {choices.map((choice) => (
                                                <NativeSelectOption
                                                    key={choice.id}
                                                    value={choice.id}
                                                >
                                                    {choice.label}
                                                </NativeSelectOption>
                                            ))}
                                        </NativeSelect>
                                    </label>
                                ) : null
                            }
                        />
                        {body}
                    </>
                )}
            </div>
        </PageShell>
    );
}
