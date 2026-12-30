// One linked student on the parent's landing page (spec/roles/parent.md §3,
// T-JM-77): their name (opening their subjects), section and the parent's
// relationship, their official subjects this semester with each grade and
// status, each opening the subject, and the newest scores (T-JM-194). Remove
// asks first (RemoveLinkDialog).
import { Link } from "react-router-dom";
import { ArrowRightIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { DotBadge } from "@/components/DotBadge";
import { GradeStatusBadge } from "@/components/GradeStatusBadge";
import { GradeStageBadge } from "@/features/parent/components/GradeStageBadge";
import { HiddenGrades } from "@/features/parent/components/HiddenGrades";
import { NewScores } from "@/features/parent/components/NewScores";
import { getNewScores, getOfficialSubjects, isGradesHidden } from "@/features/parent/lib/portal";
import { useApiData } from "@/hooks/useApiData";
import { formatGrade, getInitials } from "@/lib/format";
import { RULE_PROBLEM_SHORT } from "@/lib/rules";
import { getSubjectColor } from "@/lib/subjects";
import { fetchStudentSubjects } from "@/services/parent";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";

// link: an approved link ({ id, relationship, student: { id, name,
// programSection } }). semester: the current { semester, academicYear }, for
// its name, or null while it loads. onRemove(link): opens the confirmation.
export function LinkedStudentCard({ link, semester, onRemove }) {
    const { student } = link;
    // The API's current semester, so the subjects don't wait for its name.
    const read = useApiData(["parent", "students", student.id, "current"], (signal) =>
        fetchStudentSubjects(student.id, {}, { signal }),
    );
    const subjects = read.data ? getOfficialSubjects(read.data) : null;
    const semesterLabel = semester
        ? `${getSemesterName(semester.semester)} ${formatAcademicYear(semester.academicYear)}`
        : "";

    let body;
    if (isGradesHidden(read.error)) {
        body = <HiddenGrades error={read.error} />;
    } else if (read.error && !read.data) {
        body = (
            <LoadError
                what={`${student.name}'s subjects`}
                error={read.error}
                onRetry={read.reload}
            />
        );
    } else if (!subjects) {
        body = (
            <div aria-busy="true" className="flex flex-col gap-2">
                <span role="status" className="sr-only">
                    Loading {student.name}&apos;s subjects…
                </span>
                <ServerStartingNotice show={read.isSlow} className="m-0 empty:-mt-2" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
            </div>
        );
    } else if (subjects.length === 0) {
        body = (
            <EmptyState
                title="No official subjects this semester"
                description="Subjects show here once the student is in their professors' classes."
            />
        );
    } else {
        body = (
            <>
                <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
                    {subjects.map((subject, index) => (
                        <li key={subject.id} className="py-1 first:pt-0 last:pb-0">
                            <Link
                                to={`/parent/students/${student.id}?subject=${subject.id}`}
                                className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2 text-foreground no-underline hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                            >
                                <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                    <span className="flex min-w-0 flex-1 basis-48 items-stretch gap-3">
                                        <span
                                            aria-hidden="true"
                                            className="w-1 shrink-0 rounded-full bg-(--subject-color)"
                                            style={{ "--subject-color": getSubjectColor(index) }}
                                        />
                                        <span className="flex min-w-0 flex-col">
                                            <span className="type-small font-semibold text-primary">
                                                {subject.code}
                                            </span>{" "}
                                            <span className="type-body font-semibold wrap-anywhere">
                                                {subject.name}
                                            </span>
                                        </span>
                                    </span>{" "}
                                    <span className="flex flex-wrap items-center gap-3">
                                        <span className="flex flex-col">
                                            <span className="type-card-title tabular-nums">
                                                {formatGrade(subject.finalGrade, { decimals: 1 })}
                                            </span>{" "}
                                            {!subject.ruleProblem && (
                                                <span className="type-small text-muted-foreground">
                                                    {subject.gradeLabel}
                                                </span>
                                            )}
                                        </span>{" "}
                                        {subject.ruleProblem ? (
                                            <DotBadge tone="warning">{RULE_PROBLEM_SHORT}</DotBadge>
                                        ) : (
                                            <GradeStatusBadge status={subject.status} />
                                        )}{" "}
                                        <GradeStageBadge stage={subject.stage} />
                                    </span>
                                </span>
                                <ArrowRightIcon
                                    aria-hidden="true"
                                    className="size-4 shrink-0 text-primary"
                                />
                            </Link>
                        </li>
                    ))}
                </ul>
                <NewScores studentId={student.id} scores={getNewScores(read.data)} />
            </>
        );
    }

    return (
        <Card>
            <CardHeader className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
                    <span
                        aria-hidden="true"
                        className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary type-small font-semibold text-primary"
                    >
                        {getInitials(student.name)}
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                        <h2 className="m-0 type-section-title">
                            <Link
                                to={`/parent/students/${student.id}`}
                                className="inline-flex items-center gap-2 wrap-anywhere text-foreground no-underline hover:underline tap:min-h-11"
                            >
                                {student.name}
                                <ArrowRightIcon
                                    aria-hidden="true"
                                    className="size-4 shrink-0 text-primary"
                                />
                            </Link>
                        </h2>
                        <p className="m-0 type-small text-muted-foreground">
                            {student.programSection ?? "No section yet"} · your{" "}
                            {link.relationship.toLowerCase()}
                        </p>
                        {semesterLabel && (
                            <Badge variant="secondary" className="h-auto whitespace-normal">
                                {semesterLabel.toUpperCase()}
                            </Badge>
                        )}
                    </div>
                </div>
                <Button
                    variant="destructive"
                    onClick={() => onRemove(link)}
                    aria-label={`Remove the link with ${student.name}`}
                >
                    Remove
                </Button>
            </CardHeader>
            <CardContent>{body}</CardContent>
        </Card>
    );
}
