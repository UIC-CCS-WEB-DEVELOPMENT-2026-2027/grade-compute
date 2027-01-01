import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LockIcon, TargetIcon } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { CurrentTermRecords } from "@/features/term-records/components/CurrentTermRecords";
import { DraftInput } from "@/components/DraftInput";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ProfessorContact } from "@/components/ProfessorContact";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { GradeGauge } from "@/components/GradeGauge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupText } from "@/components/ui/input-group";
import { TermNavigation } from "@/components/TermNavigation";
import { SubjectGradeHistory } from "@/features/history/components/SubjectGradeHistory";
import { CelebrationDialog } from "@/features/subjects/components/CelebrationDialog";
import { AttendanceCard } from "@/features/subjects/components/AttendanceCard";
import { ChangeRuleDialog } from "@/features/subjects/components/ChangeRuleDialog";
import { CourseGradeCard } from "@/features/subjects/components/CourseGradeCard";
import { FinalGradeSummary } from "@/features/subjects/components/FinalGradeSummary";
import { GradeReviewPanel } from "@/features/subjects/components/GradeReviewPanel";
import { HiddenTasksCard } from "@/features/subjects/components/HiddenTasksCard";
import { ScoreChangeHistory } from "@/features/subjects/components/ScoreChangeHistory";
import { useSubjectDetail } from "@/features/subjects/hooks/useSubjectDetail";
import congratulationAudio from "@/assets/congrats-voice.mp3";
import { formatGrade, getSpaceSplitInitials } from "@/lib/format";
import { getTermStages } from "@/lib/gradeStatus";
import { cn } from "@/lib/utils";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";

// The page's shape while the subject loads: the heading, the grade summary
// with its gauges, and the records.
function SubjectDetailLoading({ isSlow }) {
    return (
        <PageShell>
            <div aria-busy="true" className="flex flex-col gap-6">
                <span role="status" className="sr-only">
                    Loading the subject…
                </span>
                <Skeleton className="h-control w-full max-w-md" />
                <div className="flex flex-col gap-3">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-9 w-full max-w-lg" />
                    <Skeleton className="h-5 w-56" />
                </div>
                <ServerStartingNotice show={isSlow} className="m-0" />
                <Skeleton className="h-48 w-full rounded-xl" />
                <Skeleton className="h-72 w-full rounded-xl" />
            </div>
        </PageShell>
    );
}

export function SubjectDetail() {
    const { subjectId } = useParams();
    const {
        terms,
        status,
        loadError,
        reload,
        handleRefused,
        isSlow,
        enrolment,
        setEnrolment,
        targetSaving,
        termKey,
        term,
        setTermKey,
        classItem,
        professor,
        isReleased,
        closedMessage,
        canPlan,
        canChangeRule,
        officialTasks,
        officialAverage,
        expectedAverage,
        targetGrade,
        updateTargetGrade,
        targetGradeError,
        celebration,
        closeCelebration,
        celebrationAudioRef,
    } = useSubjectDetail(subjectId, { openLatest: true });
    const [isRuleOpen, setIsRuleOpen] = useState(false);

    if (status === "loading") return <SubjectDetailLoading isSlow={isSlow} />;
    if (status === "error") {
        return (
            <PageShell>
                <LoadError what="This subject" error={loadError} onRetry={reload} />
            </PageShell>
        );
    }
    if (status === "notFound") {
        return (
            <PageShell showHeader={false} showFooter={false}>
                <EmptyState
                    title={
                        <h1 className="m-0 type-page-title">This subject isn&apos;t available</h1>
                    }
                    description="It may have been removed, or it belongs to another account."
                    actions={
                        <Link
                            to="/student/subject"
                            className={cn(buttonVariants(), "no-underline")}
                        >
                            Back to My Subjects
                        </Link>
                    }
                />
            </PageShell>
        );
    }

    // With one period nothing names the term or says its status on the tab.
    const hasTerms = terms.length > 1;
    const termLabel = hasTerms ? term : null;
    const stages = getTermStages(enrolment, terms);

    return (
        <PageShell>
            <audio ref={celebrationAudioRef} src={congratulationAudio} preload="auto" />
            {/* Term Navigation */}
            <TermNavigation
                termKey={termKey}
                terms={terms}
                stages={stages}
                onTermChange={setTermKey}
                note="Official scores and draft notes are separate for each term."
            />

            {/* Subject Heading */}
            <section className="w-full">
                <div className="mb-2 type-caption tracking-wide text-primary">
                    {getSemesterName(classItem.semester).toUpperCase()} ·{" "}
                    {formatAcademicYear(classItem.academicYear)}
                </div>

                <div className="mb-5 flex items-start justify-between gap-5 max-md:flex-col max-md:gap-4">
                    <div>
                        <h1 className="m-0 mb-3 type-page-title text-foreground">
                            {classItem.subjectCode} - {classItem.subjectName}
                        </h1>

                        <div className="flex flex-wrap items-center gap-2 type-small text-muted-foreground">
                            <Avatar>
                                <AvatarFallback className="bg-secondary font-semibold text-primary">
                                    {getSpaceSplitInitials(professor)}
                                </AvatarFallback>
                            </Avatar>
                            <span>{professor}</span>
                            <span className="text-border" aria-hidden="true">
                                ·
                            </span>
                            <span>{classItem.units ?? 3} units</span>
                            {!classItem.isProfessorsClass && (
                                <Badge variant="outline">Your own subject</Badge>
                            )}
                        </div>
                        <ProfessorContact of={classItem} className="mt-2" />
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-3 empty:hidden">
                        {canPlan && (
                            <Link
                                className={cn(buttonVariants(), "no-underline")}
                                to={`/student/subject/${enrolment.id}/sandbox?term=${termKey}`}
                            >
                                <TargetIcon data-icon="inline-start" aria-hidden="true" />
                                Target grade sandbox
                            </Link>
                        )}
                        {canChangeRule && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsRuleOpen(true)}
                            >
                                Change rule
                            </Button>
                        )}
                    </div>
                </div>

                {closedMessage && (
                    <Alert role="note" className="mb-5 p-4">
                        <LockIcon aria-hidden="true" />
                        <AlertDescription>{closedMessage}</AlertDescription>
                    </Alert>
                )}

                <HiddenTasksCard
                    enrolment={enrolment}
                    terms={terms}
                    onSaved={setEnrolment}
                    onRefused={handleRefused}
                    className="mb-5"
                />

                {/* The grade summary: the official grade once it's released (F27). */}
                {isReleased ? (
                    <>
                        <FinalGradeSummary
                            enrolment={enrolment}
                            termKey={termKey}
                            termLabel={termLabel}
                        />
                        {/* Each term's review is folded on its own. */}
                        <GradeReviewPanel
                            key={termKey}
                            enrolment={enrolment}
                            termKey={termKey}
                            termLabel={termLabel}
                        />
                    </>
                ) : (
                    <Card className="@container gap-5">
                        <CardContent
                            className="grid grid-cols-2 items-center gap-x-4 gap-y-6 @xl:grid-cols-3"
                            aria-label={`${term} grades`}
                        >
                            <div className="flex flex-col gap-2 @max-xl:col-span-2">
                                {closedMessage ? (
                                    <p className="m-0 flex flex-col gap-1.5 type-small text-foreground">
                                        <span className="font-semibold">Target grade</span>
                                        <strong className="type-section-title tabular-nums">
                                            {formatGrade(targetGrade)}
                                        </strong>
                                    </p>
                                ) : (
                                    <Field className="gap-2">
                                        <FieldLabel
                                            htmlFor="subject-target-grade"
                                            className="font-semibold text-foreground"
                                        >
                                            Target grade
                                        </FieldLabel>
                                        <InputGroup className="max-w-40">
                                            {/* Saved on blur / Enter, so a half-typed target
                                            (e.g. "8" on the way to "85") can't trigger
                                            the celebration. */}
                                            <DraftInput
                                                id="subject-target-grade"
                                                type="number"
                                                min="0"
                                                max="100"
                                                step="1"
                                                value={targetGrade}
                                                aria-label={`${term} target grade`}
                                                onCommit={updateTargetGrade}
                                                className="font-semibold"
                                            />
                                            <InputGroupAddon align="inline-end">
                                                <InputGroupText aria-hidden="true">
                                                    %
                                                </InputGroupText>
                                            </InputGroupAddon>
                                        </InputGroup>
                                        <small className="type-small text-highlight-text">
                                            Yellow marker shows your target
                                        </small>
                                        {targetSaving && (
                                            <small
                                                className="type-small text-muted-foreground"
                                                role="status"
                                            >
                                                Saving…
                                            </small>
                                        )}
                                        {targetGradeError && (
                                            <small
                                                className="type-small text-destructive"
                                                role="alert"
                                            >
                                                {targetGradeError}
                                            </small>
                                        )}
                                    </Field>
                                )}
                                <p className="m-0 type-small text-muted-foreground">
                                    {officialTasks.length} official assessment
                                    {officialTasks.length === 1 ? "" : "s"} recorded
                                </p>
                            </div>
                            <GradeGauge
                                label={`${term} official`}
                                grade={officialAverage}
                                target={targetGrade}
                                ariaLabelPrefix="Official grade"
                                ariaDecimals={2}
                                focusable
                                className="justify-self-center"
                                details="Professor-recorded scores only. These grades are locked."
                            />
                            <GradeGauge
                                label={`${term} expected`}
                                grade={expectedAverage}
                                target={targetGrade}
                                tone="expected"
                                ariaLabelPrefix="Expected grade"
                                ariaDecimals={2}
                                focusable
                                className="justify-self-center"
                                details="Includes student-reported draft scores with official scores taking priority."
                            />
                        </CardContent>

                        <div className="mx-(--card-spacing) flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-4 type-small text-muted-foreground">
                            <span className="flex items-center gap-2">
                                <i className="size-2 shrink-0 rounded-full bg-official" />
                                Locked official scores
                            </span>
                            <span className="flex items-center gap-2">
                                <i className="size-2 shrink-0 rounded-full bg-self-reported" />
                                Private sandbox drafts
                            </span>
                            <span>Official records never include sandbox drafts.</span>
                        </div>
                    </Card>
                )}

                <CourseGradeCard enrolment={enrolment} terms={terms} />
            </section>

            {/* Current Term Records */}
            <CurrentTermRecords
                enrolment={enrolment}
                onEnrolmentChange={setEnrolment}
                onRefused={handleRefused}
                termKey={termKey}
                term={term}
                termLabel={termLabel}
            />

            <SubjectGradeHistory enrolment={enrolment} termKey={termKey} />
            <ScoreChangeHistory enrolmentId={enrolment.id} />
            <AttendanceCard enrolmentId={enrolment.id} />
            {isRuleOpen && (
                <ChangeRuleDialog
                    enrolment={enrolment}
                    onClose={() => setIsRuleOpen(false)}
                    onChanged={(changed) => {
                        setEnrolment(changed);
                        setIsRuleOpen(false);
                    }}
                    onStale={reload}
                />
            )}
            {celebration && <CelebrationDialog message={celebration} onClose={closeCelebration} />}
        </PageShell>
    );
}
