// One class, /admin/classes/:classId (spec/roles/admin.md §6, T-JM-74): its
// subject, section, semester, professor and rule, and its roster: each
// student's name, email and section, each opening their account. No scores or
// grades.
import { Link, useParams } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApiData } from "@/hooks/useApiData";
import { cn } from "@/lib/utils";
import { fetchAdminClass } from "@/services/admin";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";

export function AdminClass() {
    const { classId } = useParams();
    const read = useApiData(["admin", "class", classId], (signal) =>
        fetchAdminClass(classId, { signal }),
    );
    const schoolClass = read.data;

    let body;
    if (read.error?.response?.status === 404) {
        body = (
            <EmptyState
                title="This class isn't available"
                description="It may have been deleted."
                actions={
                    <Link to="/admin/classes" className={cn(buttonVariants(), "no-underline")}>
                        Back to Classes
                    </Link>
                }
            />
        );
    } else if (read.error && !schoolClass) {
        body = <LoadError what="This class" error={read.error} onRetry={read.reload} />;
    } else if (!schoolClass) {
        body = (
            <div className="flex flex-col gap-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the class…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-32 w-full" />
            </div>
        );
    } else {
        const roster = schoolClass.roster ?? [];
        body = (
            <div className="flex flex-col gap-6">
                <Card>
                    <CardContent>
                        <dl className="m-0 grid gap-3 sm:grid-cols-2">
                            {[
                                ["Subject", schoolClass.subjectName],
                                ["Section", schoolClass.programSection],
                                [
                                    "Semester",
                                    `${getSemesterName(schoolClass.semester)} ${formatAcademicYear(schoolClass.academicYear)}`,
                                ],
                                [
                                    "Professor",
                                    schoolClass.kind === "professor"
                                        ? schoolClass.professorName
                                        : `${schoolClass.professorName || "Not given"} (typed by the student)`,
                                ],
                                ["Rule", schoolClass.ruleName ?? "—"],
                            ].map(([term, value]) => (
                                <div key={term} className="flex flex-col gap-0.5">
                                    <dt className="type-small text-muted-foreground">{term}</dt>
                                    <dd className="m-0 wrap-anywhere text-foreground">{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>Students ({roster.length})</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {roster.length === 0 ? (
                            <p className="m-0 type-small text-muted-foreground">
                                No students in this class.
                            </p>
                        ) : (
                            <ul className="m-0 flex list-none flex-col gap-3 p-0">
                                {roster.map((student) => (
                                    <li key={student.id} className="flex min-w-0 flex-col">
                                        <Link
                                            to={`/admin/accounts/${student.id}`}
                                            className="inline-flex items-center self-start wrap-anywhere tap:min-h-11"
                                        >
                                            {student.name}
                                        </Link>
                                        <span className="type-small wrap-anywhere text-muted-foreground">
                                            {student.email}
                                            {student.programSection &&
                                                ` · ${student.programSection}`}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <Link
                    to="/admin/classes"
                    className="inline-flex items-center self-start type-small tap:min-h-11"
                >
                    Back to Classes
                </Link>
                <PageHeading
                    eyebrow="CLASS"
                    title={
                        schoolClass
                            ? `${schoolClass.subjectCode} · ${schoolClass.programSection}`
                            : "Class"
                    }
                    description="Its students. Scores and grades stay with the professor and the students."
                />
                {body}
            </div>
        </PageShell>
    );
}
