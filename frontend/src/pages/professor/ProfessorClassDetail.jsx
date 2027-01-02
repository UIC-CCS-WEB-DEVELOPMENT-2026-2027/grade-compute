// One of the professor's classes, /professor/classes/:classId
// (spec/roles/professor.md §2, §3, §13, T-JM-65, T-JM-86): its subject and
// details, with a tab per part (?tab=): Students (the class code, the roster
// and missing tasks), Class record (?tab=scores: the sheets of tasks, official
// scores, grades and attendance; ?tab=attendance opens it too, T-JM-87) and
// Class settings, and Final grades (?tab=grades, §15, T-JM-120). A finalized
// class shows its record read-only and its other parts without their forms; a
// finalized term closes its own sheet (T-JM-211). The
// Final grades tab says how many of the students' questions wait (§16).
// Once opened, the class record stays mounted while another
// tab shows, so its unsaved changes are kept (T-JM-95). The record opens in
// full screen (T-JM-96): no sidebar, header, footer, back link, heading or
// tabs, a choice kept in this browser; out of it, it fills the window below
// the tabs. Either way the same elements stay around it, so it keeps what was
// typed.
import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { RuleProblem } from "@/components/RuleProblem";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClassRecord } from "@/features/professor/components/ClassRecord";
import { ClassStudents } from "@/features/professor/components/ClassStudents";
import { AttendanceSettingsCard } from "@/features/professor/components/AttendanceSettingsCard";
import { ClassGradingSettings } from "@/features/professor/components/ClassGradingSettings";
import { ClassSettingsSummary } from "@/features/professor/components/ClassSettingsSummary";
import { DeleteClassCard } from "@/features/professor/components/DeleteClassCard";
import { FinalGradesTab } from "@/features/professor/components/FinalGradesTab";
import { FinalizedNotice } from "@/features/professor/components/FinalizedNotice";
import { ClassSettingsCard } from "@/features/professor/components/ClassSettingsCard";
import { JoinCodeCard } from "@/features/professor/components/JoinCodeCard";
import { useFormerStudents } from "@/features/professor/hooks/useFormerStudents";
import { useStoredChoice } from "@/features/professor/hooks/useStoredChoice";
import { getFinalizedTerms, isFinalized } from "@/features/professor/lib/gradeStatus";
import { useApiData } from "@/hooks/useApiData";
import { countQuestions, countUnacknowledged } from "@/lib/questions";
import { cn } from "@/lib/utils";
import { fetchClass } from "@/services/classes";
import { fetchClassQuestions } from "@/services/questions";
import { fetchRules } from "@/services/rules";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";

const FULL_SCREEN_KEY = "compugrade-record-full-screen";
const TABS = [
    ["students", "Students"],
    ["scores", "Class record"],
    ["settings", "Class settings"],
    ["grades", "Final grades"],
];

export function ProfessorClassDetail() {
    const { classId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const classRead = useApiData(["class", classId], (signal) => fetchClass(classId, { signal }));
    const rulesRead = useApiData(["rules"], (signal) => fetchRules({ signal }));
    const questionsRead = useApiData(["class-questions", classId], (signal) =>
        fetchClassQuestions(classId, { signal }),
    );
    const schoolClass = classRead.data;
    const formerRead = useFormerStudents(schoolClass?.id ?? null);
    const waitingQuestions = countUnacknowledged(
        questionsRead.data,
        schoolClass,
        new Set(formerRead.data?.students.map(({ id }) => id)),
    );
    // Attendance is on the class record's sheets (T-JM-87): its old address opens them.
    const asked = searchParams.get("tab") === "attendance" ? "scores" : searchParams.get("tab");
    const tab = TABS.some(([key]) => key === asked) ? asked : "students";
    const [recordOpened, setRecordOpened] = useState(tab === "scores");
    if (tab === "scores" && !recordOpened) setRecordOpened(true);
    const [fullScreenChoice, setFullScreenChoice] = useStoredChoice(FULL_SCREEN_KEY, ["on", "off"]);
    const onRecord = tab === "scores";
    const [unsavedCounts, setUnsavedCounts] = useState({});
    // The same list for as long as the same terms are finalized: the record reads
    // it on every key (T-JM-211).
    const closedKey = schoolClass
        ? getFinalizedTerms(schoolClass)
              .map((term) => term.key)
              .join()
        : "";
    const closedTerms = useMemo(() => (closedKey ? closedKey.split(",") : []), [closedKey]);
    const openTab = (key) => setSearchParams({ tab: key }, { replace: true });
    const problem = schoolClass?.ruleProblem ? <RuleProblem reader="professor" /> : null;
    const fullScreen = onRecord && Boolean(schoolClass) && !problem && fullScreenChoice === "on";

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
        const closed = isFinalized(schoolClass);
        const notice = closed && <FinalizedNotice onOpenGrades={() => openTab("grades")} />;
        body = (
            <div className={cn("flex flex-col gap-6", onRecord && "min-h-0 flex-1")}>
                <div className={cn(fullScreen && "hidden")}>
                    <PageHeading
                        eyebrow={`${schoolClass.subjectCode} · ${schoolClass.programSection}`}
                        title={schoolClass.subjectName}
                        description={`${getSemesterName(schoolClass.semester)} ${formatAcademicYear(
                            schoolClass.academicYear,
                        )} · ${schoolClass.units} units${schoolClass.rule ? ` · ${schoolClass.rule.ruleName}` : ""}`}
                    />
                </div>
                <Tabs
                    value={tab}
                    onValueChange={openTab}
                    className={cn("gap-6", onRecord && "min-h-0 flex-1")}
                >
                    <TabsList
                        aria-label="Parts of this class"
                        className={cn(
                            "h-auto max-w-full shrink-0 flex-wrap justify-start rounded-3xl border border-border bg-card p-1 group-data-horizontal/tabs:h-auto",
                            fullScreen ? "hidden" : "max-sm:grid max-sm:w-full max-sm:grid-cols-2",
                        )}
                    >
                        {TABS.map(([key, label]) => (
                            <TabsTrigger
                                key={key}
                                value={key}
                                className="h-control flex-none rounded-full px-4 font-normal text-muted-foreground hover:bg-secondary hover:text-primary group-data-[variant=default]/tabs-list:data-active:shadow-button data-active:bg-primary data-active:text-primary-foreground data-active:hover:bg-primary data-active:hover:text-primary-foreground"
                            >
                                {label}
                                {key === "grades" && waitingQuestions > 0 && (
                                    <>
                                        <Badge aria-hidden="true" variant="secondary">
                                            {waitingQuestions}
                                        </Badge>
                                        <span className="sr-only">
                                            , {countQuestions(waitingQuestions)} to acknowledge
                                        </span>
                                    </>
                                )}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                    <TabsContent value="students" className="flex flex-col gap-6">
                        {notice}
                        {problem}
                        <ClassStudents
                            schoolClass={schoolClass}
                            joinCode={
                                <JoinCodeCard
                                    schoolClass={schoolClass}
                                    onChanged={classRead.setData}
                                />
                            }
                        />
                    </TabsContent>
                    <TabsContent
                        value="scores"
                        keepMounted={recordOpened}
                        className="flex min-h-80 flex-1 flex-col"
                    >
                        {problem ?? (
                            <ClassRecord
                                schoolClass={schoolClass}
                                fullScreen={fullScreen}
                                onFullScreenChange={(on) => setFullScreenChoice(on ? "on" : "off")}
                                onOpenPart={openTab}
                                readOnly={closed}
                                closedTerms={closedTerms}
                                onUnsavedChange={setUnsavedCounts}
                                onRefused={classRead.reload}
                                onClassChange={classRead.setData}
                                questions={questionsRead.data}
                            />
                        )}
                    </TabsContent>
                    <TabsContent value="settings">
                        {closed ? (
                            <div className="flex flex-col gap-6">
                                {notice}
                                <ClassSettingsSummary schoolClass={schoolClass} />
                            </div>
                        ) : rulesRead.data ? (
                            <div className="flex flex-col gap-6">
                                <ClassSettingsCard
                                    schoolClass={schoolClass}
                                    rules={rulesRead.data.filter((rule) => rule.canEdit)}
                                    onSaved={classRead.setData}
                                />
                                <ClassGradingSettings
                                    schoolClass={schoolClass}
                                    onSaved={classRead.setData}
                                />
                                <AttendanceSettingsCard
                                    schoolClass={schoolClass}
                                    onSaved={classRead.setData}
                                />
                                <DeleteClassCard schoolClass={schoolClass} />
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
                    <TabsContent value="grades" className="flex flex-col gap-6">
                        {problem}
                        <FinalGradesTab
                            schoolClass={schoolClass}
                            questionsRead={questionsRead}
                            unsavedCounts={unsavedCounts}
                        />
                    </TabsContent>
                </Tabs>
            </div>
        );
    }

    return (
        <PageShell fill={onRecord} bare={fullScreen} showFooter={!onRecord}>
            <div className={cn("flex flex-col gap-6", onRecord && "min-h-0 flex-1")}>
                <div className={cn(fullScreen && "hidden")}>
                    <BackLink to="/professor/classes">All classes</BackLink>
                </div>
                {body}
            </div>
        </PageShell>
    );
}
