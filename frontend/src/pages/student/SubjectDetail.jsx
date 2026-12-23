import { Link, useParams } from "react-router-dom";
import { LockIcon, TargetIcon } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { CurrentTermRecords } from "@/features/term-records/components/CurrentTermRecords";
import { DraftInput } from "@/components/DraftInput";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { GradeGauge } from "@/components/GradeGauge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupText } from "@/components/ui/input-group";
import { Separator } from "@/components/ui/separator";
import { TermNavigation } from "@/components/TermNavigation";
import { SubjectGradeHistory } from "@/features/history/components/SubjectGradeHistory";
import { CelebrationDialog } from "@/features/subjects/components/CelebrationDialog";
import { AttendanceCard } from "@/features/subjects/components/AttendanceCard";
import { FinalGradeSummary } from "@/features/subjects/components/FinalGradeSummary";
import { GradeReviewPanel } from "@/features/subjects/components/GradeReviewPanel";
import { ScoreChangeHistory } from "@/features/subjects/components/ScoreChangeHistory";
import { useSubjectDetail } from "@/features/subjects/hooks/useSubjectDetail";
import congratulationAudio from "@/assets/congrats-voice.mp3";
import { formatGrade, getSpaceSplitInitials } from "@/lib/format";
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
        officialTasks,
        officialAverage,
        expectedAverage,
        targetGrade,
        updateTargetGrade,
        targetGradeError,
        celebration,
        closeCelebration,
        celebrationAudioRef,
    } = useSubjectDetail(subjectId);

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

    return (
        <PageShell>
            <audio ref={celebrationAudioRef} src={congratulationAudio} preload="auto" />
            {/* Term Navigation */}
            <TermNavigation
                termKey={termKey}
                terms={terms}
                onTermChange={setTermKey}
                note="Official scores and draft notes are separate for each term."
            />

            {/* Subject Heading */}
            <section className="mb-8 w-full">
                <div className="mb-2 type-caption tracking-wide text-muted-foreground">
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
                    </div>
                    {canPlan && (
                        <Link
                            className={cn(
                                buttonVariants({ variant: "outline" }),
                                "shrink-0 rounded-full border-primary bg-secondary text-primary no-underline hover:bg-primary hover:text-primary-foreground",
                            )}
                            to={`/student/subject/${enrolment.id}/sandbox?term=${termKey}`}
                        >
                            <TargetIcon data-icon="inline-start" aria-hidden="true" />
                            Target grade sandbox
                        </Link>
                    )}
                </div>

                {closedMessage && (
                    <Alert role="note" className="mb-5 p-4">
                        <LockIcon aria-hidden="true" />
                        <AlertDescription>{closedMessage}</AlertDescription>
                    </Alert>
                )}

                {/* The grade summary: the final grade once it's released (F27). */}
                {isReleased ? (
                    <>
                        <FinalGradeSummary enrolment={enrolment} terms={terms} />
                        <GradeReviewPanel enrolment={enrolment} />
                    </>
                ) : (
                    <Card className="@container grid gap-4 border-highlight bg-highlight-soft px-(--card-spacing) shadow-none md:grid-cols-2 xl:flex xl:flex-row xl:items-center">
                        <div
                            className="flex min-w-0 flex-wrap items-center justify-evenly gap-3 md:col-span-2 xl:flex-17 xl:justify-start xl:gap-4"
                            aria-label={`${term} grades`}
                        >
                            {closedMessage ? (
                                <p className="m-0 flex flex-col gap-1.5 type-small text-foreground @max-lg:w-full">
                                    <span className="font-semibold">Target grade</span>
                                    <strong className="type-section-title text-highlight-text tabular-nums">
                                        {formatGrade(targetGrade)}
                                    </strong>
                                </p>
                            ) : (
                                <Field className="w-auto shrink-0 gap-1.5 @max-lg:w-full">
                                    <FieldLabel
                                        htmlFor="subject-target-grade"
                                        className="font-semibold text-foreground"
                                    >
                                        Target grade
                                    </FieldLabel>
                                    <InputGroup className="w-24 border-highlight-strong bg-card">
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
                                            className="font-bold"
                                        />
                                        <InputGroupAddon align="inline-end">
                                            <InputGroupText
                                                className="text-highlight-text"
                                                aria-hidden="true"
                                            >
                                                %
                                            </InputGroupText>
                                        </InputGroupAddon>
                                    </InputGroup>
                                    <small className="max-w-32 type-small text-highlight-text max-sm:max-w-none">
                                        Yellow marker shows your target
                                    </small>
                                    {targetSaving && (
                                        <small
                                            className="max-w-32 type-small text-muted-foreground max-sm:max-w-none"
                                            role="status"
                                        >
                                            Saving…
                                        </small>
                                    )}
                                    {targetGradeError && (
                                        <small
                                            className="max-w-32 type-small text-destructive max-sm:max-w-none"
                                            role="alert"
                                        >
                                            {targetGradeError}
                                        </small>
                                    )}
                                </Field>
                            )}
                            <GradeGauge
                                label={`${term} official`}
                                grade={officialAverage}
                                target={targetGrade}
                                ariaLabelPrefix="Official grade"
                                ariaDecimals={2}
                                focusable
                                className="shrink-0"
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
                                className="shrink-0"
                                details="Includes student-reported draft scores with official scores taking priority."
                            />
                        </div>

                        <Separator orientation="vertical" className="hidden h-12 xl:block" />

                        <div className="flex min-w-0 flex-col gap-2 xl:flex-10">
                            <p className="m-0 flex items-center gap-2 type-small text-muted-foreground">
                                <span className="size-2 shrink-0 rounded-full bg-self-reported" />
                                {officialTasks.length} official assessment
                                {officialTasks.length === 1 ? "" : "s"} recorded
                            </p>

                            <small className="type-small text-muted-foreground">
                                Official records never include sandbox drafts.
                            </small>
                        </div>

                        <div className="flex min-w-0 flex-col gap-2.5 border-t border-highlight pt-3 type-small text-muted-foreground md:border-0 md:pt-0 xl:flex-10">
                            <span className="flex items-center gap-2">
                                <i className="size-2 shrink-0 rounded-full bg-official" />
                                Locked official scores
                            </span>

                            <span className="flex items-center gap-2">
                                <i className="size-2 shrink-0 rounded-full bg-self-reported" />
                                Private sandbox drafts
                            </span>
                        </div>
                    </Card>
                )}
            </section>

            {/* Current Term Records */}
            <CurrentTermRecords
                enrolment={enrolment}
                onEnrolmentChange={setEnrolment}
                onRefused={handleRefused}
                term={term}
            />

            <SubjectGradeHistory enrolment={enrolment} termKey={termKey} />
            <ScoreChangeHistory enrolmentId={enrolment.id} />
            <AttendanceCard enrolmentId={enrolment.id} />
            {celebration && <CelebrationDialog message={celebration} onClose={closeCelebration} />}
        </PageShell>
    );
}
