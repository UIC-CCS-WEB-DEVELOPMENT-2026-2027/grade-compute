// The final grade on Simple view's subject once the teacher has released it
// (F27, F29): under review, what to check, task by task; final, the grade with
// a lock.
import { LockIcon } from "lucide-react";
import { DotBadge } from "@/components/DotBadge";
import { GradeGauge } from "@/components/GradeGauge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { formatDay, formatWhen } from "@/lib/format";
import { getGradeStage } from "@/lib/gradeStatus";
import { getReviewItems, hasOwnScores } from "@/lib/review";
import { getShownGrade, getShownStatus } from "@/lib/simpleView";
import { getTermLabel } from "@/lib/terms";
import { STATUS_WORDS } from "../lib/simpleText";
import { AskTeacher } from "./AskTeacher";

// The tasks where the student's own score isn't the teacher's.
function ToCheck({ enrolment, terms, questions, onRefused }) {
    const items = getReviewItems(enrolment);
    if (items.length === 0) {
        return (
            <p className="m-0 type-body text-foreground">
                {hasOwnScores(enrolment)
                    ? "Nothing to check! None of your scores are different from your teacher's."
                    : "You didn't add any scores of your own, so there is nothing to compare."}
            </p>
        );
    }
    return (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {items.map((item) => (
                <li
                    key={item.taskId}
                    className="flex flex-col gap-3 rounded-lg border border-border bg-muted px-4 py-3"
                >
                    <div className="flex flex-col gap-1">
                        <h3 className="m-0 type-card-title wrap-anywhere text-foreground">
                            {item.title}
                            {terms.length > 1 && ` (${getTermLabel(item.termKey, terms)})`}
                        </h3>
                        <p className="m-0 type-body text-foreground tabular-nums">
                            {item.kind === "missing"
                                ? "Your teacher has no score."
                                : `Your teacher has ${item.officialScore}.`}{" "}
                            You wrote {item.ownScore}.
                        </p>
                    </div>
                    <AskTeacher
                        enrolment={enrolment}
                        task={{
                            id: item.taskId,
                            maxScore: item.maxScore,
                            studentReportedScore: item.ownScore,
                        }}
                        name={item.title}
                        questions={questions}
                        onRefused={onRefused}
                    />
                </li>
            ))}
        </ul>
    );
}

// enrolment: the released subject. terms: its class's. questions and
// onRefused: Ask my teacher's.
export function SimpleGradeReview({ enrolment, terms, questions, onRefused }) {
    const isFinal = getGradeStage(enrolment) === "final";
    const { grade } = getShownGrade(enrolment);
    const { key, schoolLabel } = getShownStatus(enrolment);
    const { reviewUntil, reopened } = enrolment.class;

    return (
        <section
            aria-labelledby="final-grade"
            className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6 shadow-card"
        >
            <h2
                id="final-grade"
                className="m-0 flex items-center gap-2 type-section-title text-foreground"
            >
                {isFinal && <LockIcon aria-hidden="true" className="size-6 shrink-0" />}
                {isFinal ? "Final grade" : "Your final grade is ready to check"}
            </h2>
            <div className="flex flex-wrap items-center gap-x-10 gap-y-5">
                <GradeGauge
                    label="Final grade"
                    grade={grade}
                    target={null}
                    decimals={1}
                    ariaDecimals={1}
                />
                <div className="flex flex-col items-start gap-2">
                    <DotBadge tone={key}>{STATUS_WORDS[key]}</DotBadge>
                    {schoolLabel && (
                        <p className="m-0 type-body text-muted-foreground">
                            Your school calls this {schoolLabel}.
                        </p>
                    )}
                    {!isFinal && reviewUntil && (
                        <p className="m-0 type-body font-semibold text-foreground">
                            Check before {formatDay(reviewUntil)}
                        </p>
                    )}
                </div>
            </div>
            {reopened && (
                <Alert role="note" className="p-4">
                    <AlertTitle>
                        Your teacher opened these grades again on {formatWhen(reopened.at)}
                    </AlertTitle>
                    <AlertDescription className="wrap-anywhere">{reopened.reason}</AlertDescription>
                </Alert>
            )}
            {!isFinal && grade !== null && (
                <ToCheck
                    enrolment={enrolment}
                    terms={terms}
                    questions={questions}
                    onRefused={onRefused}
                />
            )}
        </section>
    );
}
