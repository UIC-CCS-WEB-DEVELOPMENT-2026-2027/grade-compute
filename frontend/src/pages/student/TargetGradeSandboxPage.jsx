import { Link, useParams, useSearchParams } from "react-router-dom";
import { BackLink } from "@/components/BackLink";
import { PageShell } from "@/components/layout/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyHeader } from "@/components/ui/empty";
import { TargetGradeSandbox } from "@/features/sandbox/components/TargetGradeSandbox";
import { TermNavigation } from "@/components/TermNavigation";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { canPlan, getClosedMessage } from "@/lib/gradeStatus";
import { getClassTerms, toTermKey } from "@/lib/terms";
import { useApiData } from "@/hooks/useApiData";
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
            <div className="flex flex-col gap-4 lg:flex-row">
                <Skeleton className="h-96 flex-1 rounded-xl" />
                <Skeleton className="h-64 w-full rounded-xl lg:w-80" />
            </div>
        </div>
    );
}

export function TargetGradeSandboxPage() {
    const { subjectId } = useParams();
    // Same ?term= as Subject Detail, so both pages stay on the same term.
    const [searchParams, setSearchParams] = useSearchParams();
    const enrolmentId = Number(subjectId);
    const validId = Number.isInteger(enrolmentId) && enrolmentId > 0;
    // Not live: the sandbox saves as the student types, and a read landing in
    // the middle would put older values back on screen.
    const enrolmentRead = useApiData(
        validId ? ["enrolment", enrolmentId] : null,
        (signal) => fetchEnrolment(enrolmentId, { signal }),
        { live: false },
    );
    // The class's own terms (T-JM-68): one period, or Term 1 to Term 3.
    const terms = getClassTerms(enrolmentRead.data?.class?.gradingPeriods);
    const termKey = toTermKey(searchParams.get("term"), terms);
    const enrolment = enrolmentRead.data;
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

                    <section className="mb-5 w-full">
                        <div className="mb-2 type-caption tracking-wide text-muted-foreground">
                            TARGET GRADE SANDBOX
                            {rule ? ` · ${rule.ruleName.toUpperCase()}` : ""}
                        </div>
                        <div className="flex w-full items-start justify-between gap-6 max-md:flex-col max-md:gap-4 md:gap-10 xl:gap-16">
                            <h1 className="m-0 min-w-0 flex-auto type-page-title text-foreground">
                                {enrolment.class.subjectCode} - {enrolment.class.subjectName}
                            </h1>
                            <TermNavigation
                                className="mb-0 ml-auto flex-none flex-col items-end gap-1.5"
                                termKey={termKey}
                                terms={terms}
                                onTermChange={(nextTerm) =>
                                    setSearchParams({ term: nextTerm }, { replace: true })
                                }
                                note="Private planning space. Official records stay untouched."
                            />
                        </div>
                    </section>

                    <TargetGradeSandbox
                        enrolment={enrolment}
                        onEnrolmentChange={enrolmentRead.setData}
                        termKey={termKey}
                    />
                </>
            ) : (
                <Empty className="mb-8 rounded-xl border border-solid border-border bg-muted p-4 md:p-6">
                    <EmptyHeader>
                        <h2 className="m-0 type-section-title text-primary">Sandbox unavailable</h2>
                        <p className="m-0 type-small text-muted-foreground">
                            This subject is not available for your account.
                        </p>
                    </EmptyHeader>
                    <Link
                        to="/student/subject"
                        className={cn(buttonVariants(), "rounded-full no-underline")}
                    >
                        Back to My Subjects
                    </Link>
                </Empty>
            )}
        </PageShell>
    );
}
