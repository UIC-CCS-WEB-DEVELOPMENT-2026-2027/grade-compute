import { Link, useParams, useSearchParams } from "react-router-dom";
import { BackLink } from "@/components/BackLink";
import { PageShell } from "@/components/layout/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyHeader } from "@/components/ui/empty";
import { ClosedTermSandbox } from "@/features/sandbox/components/ClosedTermSandbox";
import { TargetGradeSandbox } from "@/features/sandbox/components/TargetGradeSandbox";
import { useTermPlanSaver } from "@/features/sandbox/hooks/useTermPlanSaver";
import { useMovedTargets } from "@/features/updates/hooks/useMovedTargets";
import { TermNavigation } from "@/components/TermNavigation";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { canPlan, getClosedMessage, getTermStages } from "@/lib/gradeStatus";
import { getPlanTermKey } from "@/lib/simpleView";
import { getClassTerms, toTermKey } from "@/lib/terms";
import { useApiData } from "@/hooks/useApiData";
import { useFocusHeading } from "@/hooks/useFocusHeading";
import { useLatestTerm } from "@/hooks/useLatestTerm";
import { fetchEnrolment } from "@/services/enrolments";
import { cn } from "@/lib/utils";

// The page's shape while the subject loads: the heading, the result and the steps.
function SandboxLoading({ isSlow }) {
    return (
        <div aria-busy="true" className="flex flex-col gap-5">
            <span role="status" className="sr-only">
                Loading the sandbox…
            </span>
            <Skeleton className="h-control w-24" />
            <Skeleton className="h-9 w-full max-w-lg" />
            <ServerStartingNotice show={isSlow} className="m-0" />
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-72 w-full rounded-xl" />
        </div>
    );
}

// One subject's sandbox page.
function SubjectSandbox({ subjectId }) {
    // Same ?term= as Subject Detail, so both pages stay on the same term.
    // Without it, the last term that has a score and can still be planned (F9).
    const [searchParams, setSearchParams] = useSearchParams();
    const enrolmentId = Number(subjectId);
    const validId = Number.isInteger(enrolmentId) && enrolmentId > 0;
    // A snapshot: the sandbox saves as the student types, and a read landing in
    // the middle would put older values back on screen. It starts from every
    // score saved so far, the one typed just before it opened too (T-JM-186).
    const enrolmentRead = useApiData(
        validId ? ["enrolment", enrolmentId] : null,
        (signal) => fetchEnrolment(enrolmentId, { signal }),
        { snapshot: true },
    );
    useMovedTargets(enrolmentRead);
    // The class's own terms (T-JM-68): one period, or Term 1 to Term 3.
    const terms = getClassTerms(enrolmentRead.data?.class?.gradingPeriods);
    const latestTerm = useLatestTerm(enrolmentRead.data, terms, getPlanTermKey);
    const termKey = toTermKey(searchParams.get("term") ?? latestTerm, terms);
    const enrolment = enrolmentRead.data;
    // Held here, not by the sandbox: what wasn't saved is still there, and can
    // be sent again, after a visit to a closed term.
    const saver = useTermPlanSaver(enrolment?.id, { onRefused: enrolmentRead.reload });
    useFocusHeading();
    const rule = enrolment?.rule;
    const notFound = !validId || enrolmentRead.error?.response?.status === 404;

    if (!notFound && enrolmentRead.isLoading) {
        return (
            <PageShell headerProps={{ title: "Target Grade Sandbox", subtitle: null }}>
                <SandboxLoading isSlow={enrolmentRead.isSlow} />
            </PageShell>
        );
    }
    if (!notFound && enrolmentRead.error && !enrolment) {
        return (
            <PageShell headerProps={{ title: "Target Grade Sandbox", subtitle: null }}>
                <LoadError
                    what="This sandbox"
                    error={enrolmentRead.error}
                    onRetry={enrolmentRead.reload}
                />
            </PageShell>
        );
    }

    // Released, or read-only since its semester ended (F27).
    if (enrolment && !notFound && !canPlan(enrolment)) {
        return (
            <PageShell headerProps={{ title: "Target Grade Sandbox", subtitle: null }}>
                <EmptyState
                    title={
                        <h1 className="m-0 type-page-title">
                            The sandbox is closed for this subject
                        </h1>
                    }
                    description={
                        getClosedMessage(enrolment) ??
                        "Your professor has released its final grades."
                    }
                    actions={
                        <Link
                            to={`/student/subject/${enrolment.id}?term=${termKey}`}
                            className={cn(buttonVariants(), "no-underline")}
                        >
                            Back to {enrolment.class.subjectCode}
                        </Link>
                    }
                />
            </PageShell>
        );
    }

    return (
        <PageShell headerProps={{ title: "Target Grade Sandbox", subtitle: null }}>
            {enrolment && !notFound ? (
                <>
                    <div className="mb-2.5 flex">
                        <BackLink to={`/student/subject/${enrolment.id}?term=${termKey}`}>
                            Back
                        </BackLink>
                    </div>

                    <section className="w-full">
                        <div className="mb-2 type-caption tracking-wide text-primary">
                            TARGET GRADE SANDBOX
                            {rule ? ` · ${rule.ruleName.toUpperCase()}` : ""}
                        </div>
                        <h1 className="m-0 mb-5 type-page-title text-foreground">
                            {enrolment.class.subjectCode} - {enrolment.class.subjectName}
                        </h1>
                        <TermNavigation
                            termKey={termKey}
                            terms={terms}
                            stages={getTermStages(enrolment, terms)}
                            onTermChange={(nextTerm) =>
                                setSearchParams({ term: nextTerm }, { replace: true })
                            }
                            note="Private planning space. Official records stay untouched."
                        />
                    </section>

                    {/* Without a rule the sandbox says why, released or not. */}
                    {!rule || canPlan(enrolment, termKey) ? (
                        <TargetGradeSandbox
                            enrolment={enrolment}
                            onEnrolmentChange={enrolmentRead.setData}
                            saver={saver}
                            termKey={termKey}
                        />
                    ) : (
                        // Released while another term is still open (F27).
                        <ClosedTermSandbox
                            enrolment={enrolment}
                            terms={terms}
                            termKey={termKey}
                            openTermKey={getPlanTermKey(enrolment, terms)}
                        />
                    )}
                </>
            ) : (
                <Empty className="mb-8 rounded-xl border border-dashed border-border bg-card p-4 md:p-6">
                    <EmptyHeader>
                        <h2 className="m-0 type-section-title text-foreground">
                            Sandbox unavailable
                        </h2>
                        <p className="m-0 type-small text-muted-foreground">
                            This subject is not available for your account.
                        </p>
                    </EmptyHeader>
                    <Link to="/student/subject" className={cn(buttonVariants(), "no-underline")}>
                        Back to My Subjects
                    </Link>
                </Empty>
            )}
        </PageShell>
    );
}

export function TargetGradeSandboxPage() {
    const { subjectId } = useParams();
    // Each subject starts afresh: its unsaved plan is never another's.
    return <SubjectSandbox key={subjectId} subjectId={subjectId} />;
}
