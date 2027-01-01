// My Goal in Simple view (F29), the sandbox's address: "What grade do you
// want?", then the answer. My goal is Subject Detail's target for the term;
// the sandbox's own target and plan aren't read or changed.
import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { TermNavigation } from "@/components/TermNavigation";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { Skeleton } from "@/components/ui/skeleton";
import { GoalAnswer } from "@/features/simple-view/components/GoalAnswer";
import { GoalClosed } from "@/features/simple-view/components/GoalClosed";
import { GoalNotSaved } from "@/features/simple-view/components/GoalNotSaved";
import { GoalQuestion } from "@/features/simple-view/components/GoalQuestion";
import { NeedsRule } from "@/features/simple-view/components/NeedsRule";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { useFocusHeading } from "@/hooks/useFocusHeading";
import { useLatestTerm } from "@/hooks/useLatestTerm";
import { canPlan, getClosedMessage, getTermStages } from "@/lib/gradeStatus";
import { getRuleSettings } from "@/lib/ruleSettings";
import { getGoalAnswer, getPlanTermKey, showGrade } from "@/lib/simpleView";
import { getTermTarget, setTermTarget } from "@/lib/targets";
import { getClassTerms, getTermLabel, toTermKey } from "@/lib/terms";
import { fetchEnrolment, updateTermPlan } from "@/services/enrolments";

const PICK = "/student/goal";

function Loading({ isSlow }) {
    return (
        <div aria-busy="true" className="flex flex-col gap-6">
            <span role="status" className="sr-only">
                Loading your goal…
            </span>
            <Skeleton className="h-9 w-full max-w-md" />
            <ServerStartingNotice show={isSlow} className="m-0" />
            <Skeleton className="h-52 w-full rounded-xl" />
        </div>
    );
}

// The question, then the answer, for one term of a loaded subject. A term that
// is released while another is open says so instead (F27).
// onSaved(termKey, goal): a goal is saved, maybe of a term no longer on screen.
function Goal({ enrolment, termKey, terms, onTermChange, onSaved, onRefused }) {
    const { id, rule, class: schoolClass } = enrolment;
    // The goal just chosen, with its term: its answer shows until "Try another
    // goal", or until that term closes.
    const [chosen, setChosen] = useState(null);
    const { run } = useApiAction((goalTerm, desiredFinalGrade) =>
        updateTermPlan(id, goalTerm, { desiredFinalGrade }),
    );
    // Each term's last chosen goal, by term: { goal, isSaving, error }.
    const [goals, setGoals] = useState({});
    const { goal: unsavedGoal, isSaving = false, error } = goals[termKey] ?? {};
    const saveError = error && (error.fieldErrors.desiredFinalGrade ?? error.message);
    // The goals to send, by term, and whether they're being sent.
    const waiting = useRef(new Map());
    const isSending = useRef(false);
    const pageRef = useRef(null);
    useFocusHeading();
    const isClosed = !canPlan(enrolment, termKey);
    const isAnswered = !isClosed && chosen?.termKey === termKey;

    // Each step has its own heading, so focus moves to it as after a link.
    const previousStep = useRef(isAnswered);
    useEffect(() => {
        if (previousStep.current === isAnswered) return;
        previousStep.current = isAnswered;
        const heading = pageRef.current?.querySelector("h1");
        heading?.setAttribute("tabindex", "-1");
        heading?.focus();
    }, [isAnswered]);

    // One save at a time. A goal chosen while another is on its way goes next,
    // so the last one chosen for each term is the one that stays.
    async function saveGoal(goal) {
        const setGoal = (goalTerm, state) =>
            setGoals((current) => ({ ...current, [goalTerm]: state }));
        waiting.current.set(termKey, goal);
        setGoal(termKey, { goal, isSaving: true, error: null });
        if (isSending.current) return;
        isSending.current = true;
        while (waiting.current.size > 0) {
            const [goalTerm, sent] = waiting.current.entries().next().value;
            waiting.current.delete(goalTerm);
            const result = await run(goalTerm, sent);
            if (result.ok) onSaved(goalTerm, sent);
            if (!waiting.current.has(goalTerm)) {
                setGoal(goalTerm, { goal: sent, isSaving: false, error: result.error ?? null });
            }
            if (result.error?.status === 403) onRefused();
        }
        isSending.current = false;
    }

    function choose(goal) {
        setChosen({ termKey, goal });
        saveGoal(goal);
    }

    const hasTerms = terms.length > 1;
    let step;
    if (isAnswered) {
        const parts = [
            schoolClass.subjectName,
            ...(hasTerms ? [getTermLabel(termKey, terms)] : []),
            `My goal ${showGrade(chosen.goal)}`,
        ];
        step = (
            <GoalAnswer
                eyebrow={parts.join(" · ")}
                answer={getGoalAnswer(enrolment, termKey, chosen.goal)}
                isOwnSubject={!schoolClass.isProfessorsClass}
                saveError={saveError}
                isSaving={isSaving}
                onRetry={() => saveGoal(chosen.goal)}
                onAnother={() => setChosen(null)}
                subject={{
                    name: schoolClass.subjectName,
                    to: `/student/subject/${id}?term=${termKey}`,
                }}
            />
        );
    } else {
        step = (
            <>
                <BackLink to={PICK} className="self-start">
                    Back
                </BackLink>
                <PageHeading
                    title={
                        isClosed
                            ? `You can't plan a goal for ${getTermLabel(termKey, terms)} now`
                            : "What grade do you want?"
                    }
                    description={schoolClass.subjectName}
                />
                {hasTerms && (
                    <TermNavigation
                        termKey={termKey}
                        terms={terms}
                        stages={getTermStages(enrolment, terms)}
                        onTermChange={onTermChange}
                        className="mb-0"
                    />
                )}
                {isClosed ? (
                    <GoalClosed
                        enrolment={enrolment}
                        terms={terms}
                        termKey={termKey}
                        openTermKey={getPlanTermKey(enrolment, terms)}
                    />
                ) : (
                    <>
                        {saveError && (
                            <GoalNotSaved
                                error={saveError}
                                onRetry={() => saveGoal(unsavedGoal)}
                                isSaving={isSaving}
                            />
                        )}
                        <GoalQuestion
                            // Another term has its own goal.
                            key={termKey}
                            passingGrade={getRuleSettings(rule).passingGrade}
                            goal={getTermTarget(enrolment, termKey)}
                            onChoose={choose}
                        />
                    </>
                )}
            </>
        );
    }
    return (
        <div ref={pageRef} className="flex flex-col gap-6">
            {step}
        </div>
    );
}

export function SimpleGoal() {
    const { subjectId } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const enrolmentId = Number(subjectId);
    const validId = Number.isInteger(enrolmentId) && enrolmentId > 0;
    const read = useApiData(validId ? ["enrolment", enrolmentId] : null, (signal) =>
        fetchEnrolment(enrolmentId, { signal }),
    );
    const enrolment = read.data;
    // The class's own terms (T-JM-68). Without ?term= it opens on the last one
    // with a score that can still be planned, as the sandbox does.
    const terms = getClassTerms(enrolment?.class?.gradingPeriods);
    const latestTerm = useLatestTerm(enrolment, terms, getPlanTermKey);
    const termKey = toTermKey(searchParams.get("term") ?? latestTerm, terms);

    let page;
    if (!validId || (!enrolment && read.error?.response?.status === 404)) {
        page = (
            <EmptyState
                title={<h1 className="m-0 type-page-title">This subject isn&apos;t available</h1>}
                description="It may have been removed, or it belongs to another account."
                actions={<BackLink to={PICK}>Back</BackLink>}
            />
        );
    } else if (!enrolment) {
        page = read.error ? (
            <LoadError what="Your goal" error={read.error} onRetry={read.reload} />
        ) : (
            <Loading isSlow={read.isSlow} />
        );
    } else if (!canPlan(enrolment)) {
        page = (
            <EmptyState
                title={<h1 className="m-0 type-page-title">You can&apos;t plan a goal here now</h1>}
                description={
                    getClosedMessage(enrolment) ?? "Your teacher has released its final grades."
                }
                actions={
                    <BackLink to={`/student/subject/${enrolment.id}?term=${termKey}`}>
                        Back to {enrolment.class.subjectName}
                    </BackLink>
                }
            />
        );
    } else if (!enrolment.rule) {
        page = (
            <div className="flex flex-col gap-6">
                <PageHeading
                    title="What grade do you want?"
                    description={enrolment.class.subjectName}
                />
                <NeedsRule enrolment={enrolment} />
            </div>
        );
    } else {
        page = (
            <Goal
                key={enrolment.id}
                enrolment={enrolment}
                termKey={termKey}
                terms={terms}
                onTermChange={(next) => setSearchParams({ term: next }, { replace: true })}
                onSaved={(goalTerm, goal) =>
                    read.setData((record) => setTermTarget(record, goalTerm, goal))
                }
                onRefused={read.reload}
            />
        );
    }
    return <PageShell>{page}</PageShell>;
}
