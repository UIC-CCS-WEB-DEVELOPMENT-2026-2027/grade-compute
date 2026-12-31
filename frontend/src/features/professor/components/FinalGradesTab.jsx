// A class's Final grades tab (spec/roles/professor.md §15, T-JM-120, T-JM-211):
// whether its grades are being entered, under review or finalized. With more
// than one period, each term has its own card with its dates, missing scores and
// one next move; with one, its term is the class and no term is named. Each move
// asks first. Then the students' questions (§16, T-JM-123), with one period the
// scores still missing, the accounts deleted since (T-JM-161), and every move so
// far. The tab also warns of the tasks a hidden term keeps out of the grades
// (T-JM-164). A term moves forward only once its questions are acknowledged. If
// another tab moved the grades first, it says so and shows them as they are now.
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
import { TermGradesCard } from "@/features/professor/components/TermGradesCard";
import { ValueList } from "@/features/professor/components/ValueList";
import { useFormerStudents } from "@/features/professor/hooks/useFormerStudents";
import {
    STATUS_BADGES,
    STATUS_LABELS,
    getStatusDates,
    missingText,
} from "@/features/professor/lib/gradeStatus";
import { getHiddenNote, getReleaseWarning } from "@/features/professor/lib/hiddenTerms";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { formatWhen } from "@/lib/format";
import { countAnswer, countQuestions } from "@/lib/questions";
import { getRuleSettings } from "@/lib/ruleSettings";
import { TERM_LABELS, getClassTerms, getTermLabel } from "@/lib/terms";
import { fetchGradeStatus, finalizeTerm, releaseTerm, reopenTerm } from "@/services/classes";

// With one period, each status: what it means now and its one next action.
const STATUSES = {
    entering: {
        about: "Your students see their expected grade while you enter scores. Release the grades so they can check them before they're final.",
        action: "Release for review",
    },
    under_review: {
        about: "Your students can check their final grade. You can still change everything in this class. Finalize the grades when they're right.",
        action: "Finalize grades",
    },
    finalized: {
        about: "Your students see these grades as final, and nothing in this class can be changed. Reopen them if a grade has to be corrected.",
        action: "Reopen grades",
    },
};

// A term's button with more than one period.
const TERM_ACTIONS = {
    entering: (name) => `Release ${name} for review`,
    under_review: (name) => `Finalize ${name}`,
    finalized: (name) => `Reopen ${name}`,
};

function HiddenNote({ note }) {
    return <p className="m-0 rounded-lg bg-warning-soft p-3 type-small text-foreground">{note}</p>;
}

// With one period. With more, each term's card lists its own.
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

// A move names its term, also one the class doesn't show now. It doesn't with one
// period's own term, or a move of the whole class (term null).
function History({ history, gradingPeriods }) {
    const terms = getClassTerms(gradingPeriods);
    const nameOf = (move) => {
        const shown = terms.find((term) => term.key === move.term);
        if (!shown) return TERM_LABELS[move.term];
        return terms.length === 1 ? undefined : shown.label;
    };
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
                                    {nameOf(move) && `${nameOf(move)}: `}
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

// The card of a class with more than one period: how its terms add up.
function TermsSummary({ status, hiddenNote, hasStudents }) {
    return (
        <Card>
            <CardContent className="flex flex-col items-start gap-4">
                <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                        <h2 className="m-0 type-section-title text-foreground">Final grades</h2>
                        <Badge variant={STATUS_BADGES[status]}>{STATUS_LABELS[status]}</Badge>
                    </div>
                    <p className="m-0 type-body text-muted-foreground">
                        The final grade is the average of these terms. It&apos;s final once every
                        term is.
                    </p>
                </div>
                {hiddenNote && <HiddenNote note={hiddenNote} />}
                {!hasStudents && (
                    <p className="m-0 type-small text-muted-foreground">
                        This class has no students yet.
                    </p>
                )}
            </CardContent>
        </Card>
    );
}

// schoolClass: the class. unsavedCounts: how many changes in its class record
// aren't saved yet, by term: { prelim: 3 }. questionsRead: useApiData's read of
// the students' questions.
export function FinalGradesTab({ schoolClass, questionsRead, unsavedCounts = {} }) {
    const read = useApiData(["class-grades", schoolClass.id], (signal) =>
        fetchGradeStatus(schoolClass.id, { signal }),
    );
    // The key of the term whose dialog is open, and what a term's button last said.
    const [asking, setAsking] = useState(null);
    const [message, setMessage] = useState(null);
    const release = useApiAction((term, until) => releaseTerm(schoolClass.id, term, until));
    const finalize = useApiAction((term) => finalizeTerm(schoolClass.id, term));
    const reopen = useApiAction((term, reason) => reopenTerm(schoolClass.id, term, reason));
    const grades = read.data;
    const former = useFormerStudents(schoolClass.id).data;
    const formerIds = new Set(former?.students.map(({ id }) => id));
    const terms = getClassTerms(schoolClass.gradingPeriods);
    const isOnePeriod = terms.length === 1;
    const hasStudents = schoolClass.studentCount !== 0;

    // With more than one period the cards need `terms`, which an API still being
    // deployed, or an answer kept from before it, doesn't have.
    if ((read.error && !grades) || (grades && !isOnePeriod && !grades.terms)) {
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

    // With one period its term is the class, so the class's own fields answer.
    const gradeOf = (data, key) =>
        isOnePeriod ? data : data.terms.find((each) => each.term === key);
    // The term's name in sentences; none with one period.
    const nameOf = (key) => (isOnePeriod ? null : getTermLabel(key, terms));
    const messageFor = (key) => (message?.term === key ? message.text : "");
    // What a term's button says, and the button that confirms it.
    const labelOf = (key) => {
        const { status } = gradeOf(grades, key);
        return isOnePeriod ? STATUSES[status].action : TERM_ACTIONS[status](nameOf(key));
    };

    async function move(action, ...args) {
        const term = asking;
        setMessage(null);
        const result = await action.run(term, ...args);
        if (result.ok) {
            read.setData(result.data);
            const status = STATUS_LABELS[gradeOf(result.data, term).status].toLowerCase();
            const subject = isOnePeriod ? "These grades are" : `${nameOf(term)} is`;
            setMessage({ term, text: `${subject} now ${status}.` });
            setAsking(null);
        } else if (result.error?.status === 409) {
            setMessage({ term, text: result.error.apiMessage ?? result.error.message });
            action.clearError();
            setAsking(null);
            read.reload();
        }
    }

    function close(action) {
        action.clearError();
        setAsking(null);
    }

    // The API refuses this too; saying it first saves a dialog.
    function askFirst(term) {
        const grade = gradeOf(grades, term);
        const waiting = grade.unacknowledgedQuestions;
        setMessage(null);
        if (waiting > 0 && grade.status !== "finalized") {
            const text = `Acknowledge ${countQuestions(waiting)} from your students first.`;
            setMessage({ term, text });
            read.reload();
            return;
        }
        setAsking(term);
    }

    const first = terms[0].key;
    const hiddenNote = getHiddenNote(schoolClass);
    const asked = asking && gradeOf(grades, asking);
    const unsavedCount = isOnePeriod
        ? Object.values(unsavedCounts).reduce((total, count) => total + count, 0)
        : (unsavedCounts[asking] ?? 0);
    const dates = getStatusDates(grades);
    // With no official score a term has no grade, unless the rule counts its
    // unscored tasks as 0.
    const countsEmpty = getRuleSettings(schoolClass.rule).emptyTasks === "zero";
    const hasNoGrade =
        asked && !asked.hasScores && !(countsEmpty && asked.missingScores.length > 0);

    return (
        <div className="flex flex-col gap-6">
            {isOnePeriod ? (
                <Card>
                    <CardContent className="flex flex-col items-start gap-4">
                        <div className="flex flex-col gap-2">
                            <div className="flex flex-wrap items-center gap-3">
                                <h2 className="m-0 type-section-title text-foreground">
                                    Final grades
                                </h2>
                                <Badge variant={STATUS_BADGES[grades.status]}>
                                    {STATUS_LABELS[grades.status]}
                                </Badge>
                            </div>
                            <p className="m-0 type-body text-muted-foreground">
                                {STATUSES[grades.status].about}
                            </p>
                        </div>
                        {dates.length > 0 && <ValueList items={dates} />}
                        {hiddenNote && <HiddenNote note={hiddenNote} />}
                        <Button
                            type="button"
                            variant={grades.status === "finalized" ? "outline" : "default"}
                            onClick={() => askFirst(first)}
                        >
                            {labelOf(first)}
                        </Button>
                        <p
                            role="status"
                            className="m-0 type-small text-muted-foreground empty:hidden"
                        >
                            {messageFor(first)}
                        </p>
                    </CardContent>
                </Card>
            ) : (
                <>
                    <TermsSummary
                        status={grades.status}
                        hiddenNote={hiddenNote}
                        hasStudents={hasStudents}
                    />
                    {grades.terms.map((grade) => (
                        <TermGradesCard
                            key={grade.term}
                            name={nameOf(grade.term)}
                            grade={grade}
                            hasStudents={hasStudents}
                            action={labelOf(grade.term)}
                            message={messageFor(grade.term)}
                            onAsk={() => askFirst(grade.term)}
                        />
                    ))}
                </>
            )}
            <QuestionsCard
                schoolClass={schoolClass}
                read={questionsRead}
                formerIds={formerIds}
                onAnswer={(term, before, after) =>
                    read.setData((current) => countAnswer(current, term, before, after))
                }
            />
            {isOnePeriod && (
                <MissingScores missingScores={grades.missingScores} schoolClass={schoolClass} />
            )}
            <DeletedAccountsNote dates={former?.deletedAccounts ?? []} />
            <History history={grades.history} gradingPeriods={schoolClass.gradingPeriods} />

            {asked?.status === "entering" && (
                <ReleaseGradesDialog
                    termName={nameOf(asking)}
                    label={labelOf(asking)}
                    // Only a one-period class hides terms, and its release is the last one.
                    hiddenWarning={getReleaseWarning(schoolClass)}
                    missingScores={asked.missingScores}
                    hasNoScores={!isOnePeriod && hasNoGrade}
                    unsavedCount={unsavedCount}
                    action={release}
                    onConfirm={(until) => move(release, until)}
                    onClose={() => close(release)}
                />
            )}
            {asked?.status === "under_review" && (
                <FinalizeGradesDialog
                    schoolClass={schoolClass}
                    termName={nameOf(asking)}
                    label={labelOf(asking)}
                    isLastTerm={
                        !isOnePeriod &&
                        grades.terms.every(
                            (each) => each.term === asking || each.status === "finalized",
                        )
                    }
                    unsavedCount={unsavedCount}
                    unansweredCount={asked.unansweredQuestions}
                    action={finalize}
                    onConfirm={() => move(finalize)}
                    onClose={() => close(finalize)}
                />
            )}
            {asked?.status === "finalized" && (
                <ReopenGradesDialog
                    termName={nameOf(asking)}
                    label={labelOf(asking)}
                    action={reopen}
                    onConfirm={(reason) => move(reopen, reason)}
                    onClose={() => close(reopen)}
                />
            )}
        </div>
    );
}
