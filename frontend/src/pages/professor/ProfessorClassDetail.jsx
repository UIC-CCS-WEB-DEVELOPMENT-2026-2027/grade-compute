// One of the professor's classes, /professor/classes/:classId
// (spec/roles/professor.md §2, §3, §13, T-JM-65): its subject and details,
// with a tab per part (?tab=): Students (the class code, the roster and
// missing tasks), Scores (tasks and the official-scores grid) and Class
// settings.
import { Link, useParams, useSearchParams } from "react-router-dom";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClassScores } from "@/features/professor/components/ClassScores";
import { ClassStudents } from "@/features/professor/components/ClassStudents";
import { AttendanceSettingsCard } from "@/features/professor/components/AttendanceSettingsCard";
import { ClassAttendance } from "@/features/professor/components/ClassAttendance";
import { ClassGradingSettings } from "@/features/professor/components/ClassGradingSettings";
import { ClassSettingsCard } from "@/features/professor/components/ClassSettingsCard";
import { JoinCodeCard } from "@/features/professor/components/JoinCodeCard";
import { useApiData } from "@/hooks/useApiData";
import { cn } from "@/lib/utils";
import { fetchClass } from "@/services/classes";
import { fetchRules } from "@/services/rules";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";

const TABS = [
    ["students", "Students"],
    ["scores", "Scores"],
    ["attendance", "Attendance"],
    ["settings", "Class settings"],
];

export function ProfessorClassDetail() {
    const { classId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const classRead = useApiData(["class", classId], (signal) => fetchClass(classId, { signal }));
    const rulesRead = useApiData(["rules"], (signal) => fetchRules({ signal }));
    const schoolClass = classRead.data;
    // Attendance has a tab only while the class takes it (T-JM-69).
    const tabs = TABS.filter(([key]) => key !== "attendance" || schoolClass?.attendance);
    const tab = tabs.some(([key]) => key === searchParams.get("tab"))
        ? searchParams.get("tab")
        : "students";

    let body;
    if (classRead.error?.response?.status === 404) {
        body = (
            <EmptyState
                title="This class isn't available"
                description="It may have been deleted, or it belongs to another professor."
                actions={
                    <Link to="/professor/classes" className={cn(buttonVariants(), "no-underline")}>
                        Back to Classes
                    </Link>
                }
            />
        );
    } else if (classRead.error && !schoolClass) {
        body = <LoadError what="This class" error={classRead.error} onRetry={classRead.reload} />;
    } else if (!schoolClass) {
        body = (
            <div className="flex flex-col gap-4" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the class…
                </span>
                <ServerStartingNotice show={classRead.isSlow} />
                <Skeleton className="h-16 w-2/3" />
                <Skeleton className="h-48 w-full" />
            </div>
        );
    } else {
        body = (
            <div className="flex flex-col gap-6">
                <PageHeading
                    eyebrow={`${schoolClass.subjectCode} · ${schoolClass.programSection}`}
                    title={schoolClass.subjectName}
                    description={`${getSemesterName(schoolClass.semester)} ${formatAcademicYear(
                        schoolClass.academicYear,
                    )} · ${schoolClass.units} units · ${schoolClass.rule?.ruleName ?? ""}`}
                />
                <Tabs
                    value={tab}
                    onValueChange={(value) => setSearchParams({ tab: value }, { replace: true })}
                    className="gap-6"
                >
                    <TabsList
                        variant="line"
                        aria-label="Parts of this class"
                        className="h-auto flex-wrap"
                    >
                        {tabs.map(([key, label]) => (
                            <TabsTrigger key={key} value={key} className="tap:min-h-11">
                                {label}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                    <TabsContent value="students" className="flex flex-col gap-6">
                        <JoinCodeCard schoolClass={schoolClass} onChanged={classRead.setData} />
                        <ClassStudents schoolClass={schoolClass} />
                    </TabsContent>
                    <TabsContent value="scores">
                        <ClassScores schoolClass={schoolClass} />
                    </TabsContent>
                    {schoolClass.attendance && (
                        <TabsContent value="attendance">
                            <ClassAttendance schoolClass={schoolClass} />
                        </TabsContent>
                    )}
                    <TabsContent value="settings">
                        {rulesRead.data ? (
                            <div className="flex flex-col gap-6">
                                <ClassSettingsCard
                                    schoolClass={schoolClass}
                                    rules={rulesRead.data.filter((rule) => rule.canEdit)}
                                    onSaved={classRead.setData}
                                />
                                <AttendanceSettingsCard
                                    key={`attendance-${schoolClass.updatedAt}`}
                                    schoolClass={schoolClass}
                                    onSaved={classRead.setData}
                                />
                                <ClassGradingSettings
                                    key={schoolClass.updatedAt}
                                    schoolClass={schoolClass}
                                    onSaved={classRead.setData}
                                />
                            </div>
                        ) : rulesRead.error ? (
                            <LoadError
                                what="Your rules"
                                error={rulesRead.error}
                                onRetry={rulesRead.reload}
                            />
                        ) : (
                            <Skeleton className="h-64 w-full" />
                        )}
                    </TabsContent>
                </Tabs>
            </div>
        );
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <div>
                    <BackLink to="/professor/classes">All classes</BackLink>
                </div>
                {body}
            </div>
        </PageShell>
    );
}
