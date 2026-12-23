// One linked student on the parent's landing page (spec/roles/parent.md §3,
// T-JM-77): their name (opening their subjects), section and the parent's
// relationship, and their official subjects this semester with each final
// grade and status. Remove asks first (RemoveLinkDialog).
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { GradeStatusBadge } from "@/components/GradeStatusBadge";
import { GradeStageBadge } from "@/features/parent/components/GradeStageBadge";
import { getOfficialSubjects } from "@/features/parent/lib/portal";
import { useApiData } from "@/hooks/useApiData";
import { formatGrade } from "@/lib/format";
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
    if (read.error && !read.data) {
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
                <ServerStartingNotice show={read.isSlow} className="m-0" />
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
            <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
                {subjects.map((subject) => (
                    <li
                        key={subject.id}
                        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0"
                    >
                        <span className="flex min-w-0 flex-col">
                            <span className="type-body font-semibold text-foreground">
                                {subject.code}
                            </span>
                            <span className="type-small wrap-anywhere text-muted-foreground">
                                {subject.name}
                            </span>
                        </span>
                        <span className="flex flex-wrap items-center gap-3">
                            <span className="type-body font-semibold tabular-nums text-foreground">
                                {formatGrade(subject.finalGrade, { decimals: 1 })}
                            </span>
                            <GradeStatusBadge status={subject.status} />
                            <GradeStageBadge stage={subject.stage} />
                        </span>
                    </li>
                ))}
            </ul>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <h2 className="m-0 type-card-title">
                        <Link
                            to={`/parent/students/${student.id}`}
                            className="inline-flex items-center wrap-anywhere tap:min-h-11"
                        >
                            {student.name}
                        </Link>
                    </h2>
                </CardTitle>
                <p className="m-0 type-small text-muted-foreground">
                    {student.programSection ?? "No section yet"} · your{" "}
                    {link.relationship.toLowerCase()}
                </p>
                <CardAction>
                    <Button
                        variant="outline"
                        onClick={() => onRemove(link)}
                        aria-label={`Remove the link with ${student.name}`}
                    >
                        Remove
                    </Button>
                </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
                {semesterLabel && (
                    <p className="m-0 type-caption tracking-widest text-muted-foreground">
                        {semesterLabel.toUpperCase()}
                    </p>
                )}
                {body}
            </CardContent>
        </Card>
    );
}
