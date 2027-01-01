// A subject in Simple view (F29), /student/subject/:subjectId: the term's grade
// with my goal, or once released its grade to check, the course's grade, then
// my scores, and the rest under More.
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LockIcon, TargetIcon } from "lucide-react";
import congratulationAudio from "@/assets/congrats-voice.mp3";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ProfessorContact } from "@/components/ProfessorContact";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { TermNavigation } from "@/components/TermNavigation";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { NeedsRule } from "@/features/simple-view/components/NeedsRule";
import { SimpleCourseGrade } from "@/features/simple-view/components/SimpleCourseGrade";
import { SimpleGrade } from "@/features/simple-view/components/SimpleGrade";
import { SimpleGradeReview } from "@/features/simple-view/components/SimpleGradeReview";
import { SimpleMore } from "@/features/simple-view/components/SimpleMore";
import { SimpleScores } from "@/features/simple-view/components/SimpleScores";
import { CELEBRATION_WORDS } from "@/features/simple-view/lib/simpleText";
import { useScoreSaver } from "@/features/term-records/hooks/useScoreSaver";
import { CelebrationDialog } from "@/features/subjects/components/CelebrationDialog";
import { HiddenTasksCard } from "@/features/subjects/components/HiddenTasksCard";
import { useSubjectDetail } from "@/features/subjects/hooks/useSubjectDetail";
import { useApiData } from "@/hooks/useApiData";
import { getTermStages } from "@/lib/gradeStatus";
import { getRuleLeaves } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { fetchMyQuestions } from "@/services/questions";

const MY_SUBJECTS = "/student/subject";

function Loading({ isSlow }) {
    return (
        <PageShell>
            <div aria-busy="true" className="flex flex-col gap-6">
                <span role="status" className="sr-only">
                    Loading the subject…
                </span>
                <Skeleton className="h-9 w-full max-w-md" />
                <ServerStartingNotice show={isSlow} className="m-0" />
                <Skeleton className="h-44 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
            </div>
        </PageShell>
    );
}

// The loaded subject. detail: from useSubjectDetail.
function Subject({ detail }) {
    const { enrolment, setEnrolment, handleRefused, terms, termKey } = detail;
    const { class: schoolClass, rule } = enrolment;
    const criteria = getRuleLeaves(rule);
    // With one period nothing names the term or says its status on its button.
    const termLabel = terms.length > 1 ? detail.term : null;
    const questionsRead = useApiData(
        schoolClass.isProfessorsClass ? ["questions", enrolment.id] : null,
        (signal) => fetchMyQuestions(enrolment.id, { signal }),
    );
    const [showsMore, setShowsMore] = useState(false);
    const [isAdding, setIsAdding] = useState(false);
    // Raised to put the focus in the task form.
    const [formFocus, setFormFocus] = useState(0);
    const shared = { enrolment, onRefused: handleRefused };
    const changes = { ...shared, termKey, onEnrolmentChange: setEnrolment };
    const saver = useScoreSaver(changes);

    function openTaskForm() {
        setShowsMore(true);
        setIsAdding(true);
        setFormFocus((count) => count + 1);
    }

    return (
        <div className="flex flex-col gap-6">
            <BackLink to={MY_SUBJECTS} className="self-start">
                Back to My Subjects
            </BackLink>
            <PageHeading
                title={schoolClass.subjectName}
                description={
                    schoolClass.professorName && (
                        <>
                            {schoolClass.professorName}
                            <ProfessorContact of={schoolClass} />
                        </>
                    )
                }
                actions={
                    detail.canPlan &&
                    rule && (
                        <Link
                            to={`${MY_SUBJECTS}/${enrolment.id}/sandbox?term=${termKey}`}
                            className={cn(buttonVariants({ variant: "outline" }), "no-underline")}
                        >
                            <TargetIcon data-icon="inline-start" aria-hidden="true" />
                            Plan my goal
                        </Link>
                    )
                }
            />
            {detail.closedMessage && (
                <Alert role="note" className="p-4">
                    <LockIcon aria-hidden="true" />
                    <AlertDescription>{detail.closedMessage}</AlertDescription>
                </Alert>
            )}
            <HiddenTasksCard
                enrolment={enrolment}
                terms={terms}
                onSaved={setEnrolment}
                onRefused={handleRefused}
            />
            {terms.length > 1 && rule && (
                <TermNavigation
                    termKey={termKey}
                    terms={terms}
                    stages={getTermStages(enrolment, terms)}
                    onTermChange={detail.setTermKey}
                    className="mb-0"
                />
            )}
            {!rule && <NeedsRule enrolment={enrolment} />}
            {detail.isReleased && rule && (
                <SimpleGradeReview
                    // Each term's own, with its dialogs.
                    key={termKey}
                    {...shared}
                    termKey={termKey}
                    termLabel={termLabel}
                    questions={questionsRead.data}
                />
            )}
            {!detail.isReleased && rule && (
                <SimpleGrade enrolment={enrolment} termKey={termKey} goal={detail.targetGrade} />
            )}
            {rule && <SimpleCourseGrade enrolment={enrolment} terms={terms} />}
            {questionsRead.error && !questionsRead.data && (
                <p role="alert" className="m-0 type-body text-destructive">
                    Your questions to your teacher couldn&apos;t be loaded.{" "}
                    <Button type="button" variant="link" onClick={questionsRead.reload}>
                        Try again
                    </Button>
                </p>
            )}
            {rule && (
                <>
                    <SimpleScores
                        // Each term starts afresh: no "Score saved!" from another.
                        key={termKey}
                        {...shared}
                        termKey={termKey}
                        termLabel={termLabel}
                        criteria={criteria}
                        saver={saver}
                        questions={questionsRead.data}
                        onAddTask={openTaskForm}
                    />
                    <SimpleMore
                        {...changes}
                        termLabel={termLabel}
                        criteria={criteria}
                        saver={saver}
                        open={showsMore}
                        onOpenChange={setShowsMore}
                        isAdding={isAdding}
                        onAddingChange={(next) => {
                            setIsAdding(next);
                            if (next) setFormFocus((count) => count + 1);
                        }}
                        focusRequest={formFocus}
                    />
                </>
            )}
        </div>
    );
}

export function SimpleSubjectDetail() {
    const { subjectId } = useParams();
    const { celebrationAudioRef, celebration, closeCelebration, ...detail } = useSubjectDetail(
        subjectId,
        { openLatest: true, celebrationMessages: CELEBRATION_WORDS },
    );

    if (detail.status === "loading") return <Loading isSlow={detail.isSlow} />;
    if (detail.status === "error") {
        return (
            <PageShell>
                <LoadError what="This subject" error={detail.loadError} onRetry={detail.reload} />
            </PageShell>
        );
    }
    if (detail.status === "notFound") {
        return (
            <PageShell>
                <EmptyState
                    title={
                        <h1 className="m-0 type-page-title">This subject isn&apos;t available</h1>
                    }
                    description="It may have been removed, or it belongs to another account."
                    actions={<BackLink to={MY_SUBJECTS}>Back to My Subjects</BackLink>}
                />
            </PageShell>
        );
    }

    return (
        <PageShell>
            <audio ref={celebrationAudioRef} src={congratulationAudio} preload="auto" />
            <Subject detail={detail} />
            {celebration && (
                <CelebrationDialog
                    message={celebration}
                    eyebrow="MY GOAL REACHED"
                    onClose={closeCelebration}
                />
            )}
        </PageShell>
    );
}
