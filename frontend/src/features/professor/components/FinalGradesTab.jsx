// A class's Final grades tab (spec/roles/professor.md §15, T-JM-120): whether
// its grades are being entered, under review or finalized, with the dates, the
// one next action (each asks first), the students' questions (§16, T-JM-123),
// the scores still missing, the tasks a hidden term keeps out of the grades
// (T-JM-164), the accounts deleted since (T-JM-161), and every move so far. The
// grades move forward only once every question is acknowledged. If another tab
// moved the grades first, it says so and shows them as they are now.
import { useState } from "react";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DeletedAccountsNote } from "@/features/professor/components/DeletedAccountsNote";
import { FinalizeGradesDialog } from "@/features/professor/components/FinalizeGradesDialog";
import { QuestionsCard } from "@/features/professor/components/QuestionsCard";
import { ReleaseGradesDialog } from "@/features/professor/components/ReleaseGradesDialog";
import { ReopenGradesDialog } from "@/features/professor/components/ReopenGradesDialog";
import { ValueList } from "@/features/professor/components/ValueList";
import { useFormerStudents } from "@/features/professor/hooks/useFormerStudents";
import { STATUS_LABELS, missingText } from "@/features/professor/lib/gradeStatus";
import { getHiddenNote, getReleaseWarning } from "@/features/professor/lib/hiddenTerms";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { formatDay, formatWhen } from "@/lib/format";
import { countAnswer, countQuestions } from "@/lib/questions";
import { getClassTerms, getTermLabel } from "@/lib/terms";
import { fetchGradeStatus, finalizeGrades, releaseGrades, reopenGrades } from "@/services/classes";

// Each status: what it means now, its one next action and its badge.
const STATUSES = {
    entering: {
        about: "Your students see their expected grade while you enter scores. Release the grades so they can check them before they're final.",
        action: "Release for review",
        badge: "secondary",
    },
    under_review: {
        about: "Your students can check their final grade. You can still change everything in this class. Finalize the grades when they're right.",
        action: "Finalize grades",
        badge: "outline",
    },
    finalized: {
        about: "Your students see these grades as final, and nothing in this class can be changed. Reopen them if a grade has to be corrected.",
        action: "Reopen grades",
        badge: "default",
    },
};

function MissingScores({ missingScores, schoolClass }) {
    const terms = getClassTerms(schoolClass.gradingPeriods);
    let summary = "Every student has an official score for every task.";
    if (schoolClass.studentCount === 0) summary = "This class has no students yet.";
    else if (missingScores.length) {
        summary = "Tasks where some students have no official score. They don't stop a release.";
    }
    return (
        <Card>
            <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                    <h2 className="m-0 type-section-title text-foreground">Missing scores</h2>
                    <p className="m-0 type-small text-muted-foreground">{summary}</p>
                </div>
                {missingScores.length > 0 && (
                    <ul
                        aria-label="Missing scores"
                        className="m-0 flex list-none flex-col gap-3 p-0"
                    >
                        {missingScores.map((missing) => (
                            <li
                                key={missing.taskId}
                                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 rounded-lg border border-border bg-muted px-4 py-3"
                            >
                                <span className="type-body font-semibold wrap-anywhere text-foreground">
                                    {`${getTermLabel(missing.term, terms)} · ${missing.title}`}
                                </span>
                                <span className="type-small text-muted-foreground">
                                    {missingText(missing.count)}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
}

function History({ history }) {
    return (
        <Card>
            <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                    <h2 className="m-0 type-section-title text-foreground">History</h2>
                    <p className="m-0 type-small text-muted-foreground">
                        {history.length
                            ? "Every time these grades moved on or back, newest first."
                            : "These grades haven't been released yet."}
                    </p>
                </div>
                {history.length > 0 && (
                    <ul aria-label="History" className="m-0 flex list-none flex-col gap-3 p-0">
                        {history.map((move, index) => (
                            <li
                                key={index}
                                className="flex flex-col gap-0.5 rounded-lg border border-border bg-muted px-4 py-3"
                            >
                                <span className="type-body font-semibold text-foreground">
                                    {STATUS_LABELS[move.from]} → {STATUS_LABELS[move.to]}
                                </span>
                                <span className="type-small text-muted-foreground">
                                    {move.changedBy ?? "a former account"} ·{" "}
                                    {formatWhen(move.changedAt)}
                                </span>
                                {move.reason && (
                                    <span className="type-small wrap-anywhere text-foreground">
                                        Reason: {move.reason}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
}

// schoolClass: the class. unsavedCounts: how many changes in its class record
// aren't saved yet, by term: { prelim: 3 }. questionsRead: useApiData's read of the students' questions.
export function FinalGradesTab({ schoolClass, questionsRead, unsavedCounts = {} }) {
    const unsavedCount = Object.values(unsavedCounts).reduce((total, count) => total + count, 0);
    const read = useApiData(["class-grades", schoolClass.id], (signal) =>
        fetchGradeStatus(schoolClass.id, { signal }),
    );
    const [isAsking, setIsAsking] = useState(false);
    const [message, setMessage] = useState("");
    const release = useApiAction((until) => releaseGrades(schoolClass.id, until));
    const finalize = useApiAction(() => finalizeGrades(schoolClass.id));
    const reopen = useApiAction((reason) => reopenGrades(schoolClass.id, reason));
    const grades = read.data;
    const former = useFormerStudents(schoolClass.id).data;
    const formerIds = new Set(former?.students.map(({ id }) => id));

    if (read.error && !grades) {
        return <LoadError what="The final grades" error={read.error} onRetry={read.reload} />;
    }
    if (!grades) {
        return (
            <div className="flex flex-col gap-4" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the final grades…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-48 w-full" />
                <Skeleton className="h-32 w-full" />
            </div>
        );
    }

    async function move(action, ...args) {
        setMessage("");
        const result = await action.run(...args);
        if (result.ok) {
            read.setData(result.data);
            setMessage(`These grades are now ${STATUS_LABELS[result.data.status].toLowerCase()}.`);
            setIsAsking(false);
        } else if (result.error?.status === 409) {
            setMessage(result.error.apiMessage ?? result.error.message);
            action.clearError();
            setIsAsking(false);
            read.reload();
        }
    }

    function close(action) {
        action.clearError();
        setIsAsking(false);
    }

    // The API refuses this too; saying it first saves a dialog.
    function askFirst() {
        const waiting = grades.unacknowledgedQuestions;
        setMessage("");
        if (waiting > 0 && grades.status !== "finalized") {
            setMessage(`Acknowledge ${countQuestions(waiting)} from your students first.`);
            read.reload();
            return;
        }
        setIsAsking(true);
    }

    const { about, action, badge } = STATUSES[grades.status];
    const hiddenNote = getHiddenNote(schoolClass);
    const dates = [
        grades.releasedAt && ["Released", formatWhen(grades.releasedAt)],
        grades.status === "under_review" && [
            "Review until",
            grades.reviewUntil ? formatDay(grades.reviewUntil) : "No date",
        ],
        grades.finalizedAt && ["Finalized on", formatWhen(grades.finalizedAt)],
    ].filter(Boolean);

    return (
        <div className="flex flex-col gap-6">
            <Card>
                <CardContent className="flex flex-col items-start gap-4">
                    <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="m-0 type-section-title text-foreground">Final grades</h2>
                            <Badge variant={badge}>{STATUS_LABELS[grades.status]}</Badge>
                        </div>
                        <p className="m-0 type-body text-muted-foreground">{about}</p>
                    </div>
                    {dates.length > 0 && <ValueList items={dates} />}
                    {hiddenNote && (
                        <p className="m-0 rounded-lg bg-warning-soft p-3 type-small text-foreground">
                            {hiddenNote}
                        </p>
                    )}
                    <Button
                        type="button"
                        variant={grades.status === "finalized" ? "outline" : "default"}
                        onClick={askFirst}
                    >
                        {action}
                    </Button>
                    <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                        {message}
                    </p>
                </CardContent>
            </Card>
            <QuestionsCard
                schoolClass={schoolClass}
                read={questionsRead}
                formerIds={formerIds}
                onAnswer={(before, after) =>
                    read.setData((current) => countAnswer(current, before, after))
                }
            />
            <MissingScores missingScores={grades.missingScores} schoolClass={schoolClass} />
            <DeletedAccountsNote dates={former?.deletedAccounts ?? []} />
            <History history={grades.history} />

            {isAsking && grades.status === "entering" && (
                <ReleaseGradesDialog
                    hiddenWarning={getReleaseWarning(schoolClass)}
                    missingScores={grades.missingScores}
                    unsavedCount={unsavedCount}
                    action={release}
                    onConfirm={(until) => move(release, until)}
                    onClose={() => close(release)}
                />
            )}
            {isAsking && grades.status === "under_review" && (
                <FinalizeGradesDialog
                    schoolClass={schoolClass}
                    unsavedCount={unsavedCount}
                    unansweredCount={grades.unansweredQuestions}
                    action={finalize}
                    onConfirm={() => move(finalize)}
                    onClose={() => close(finalize)}
                />
            )}
            {isAsking && grades.status === "finalized" && (
                <ReopenGradesDialog
                    action={reopen}
                    onConfirm={(reason) => move(reopen, reason)}
                    onClose={() => close(reopen)}
                />
            )}
        </div>
    );
}
