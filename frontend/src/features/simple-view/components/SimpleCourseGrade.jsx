// The course's final grade on a Simple view subject (F29), once one of a
// class's terms is released: the teacher's grade so far, final once every term
// is. The term buttons say each term's own status.
import { LockIcon } from "lucide-react";
import { DotBadge } from "@/components/DotBadge";
import { EMPTY_COUNTS_ZERO, hasTaskCountedAsZero } from "@/features/subjects/lib/emptyTasks";
import { calculateOfficialFinalGrade } from "@/lib/grades";
import { getGradeStage, isAnyTermReleased } from "@/lib/gradeStatus";
import { getGradeStatus, getRuleSettings } from "@/lib/ruleSettings";
import { showGrade } from "@/lib/simpleView";
import { STATUS_WORDS } from "../lib/simpleText";

// enrolment: the subject. terms: its class's. Nothing shows with one period,
// whose one term is the course.
export function SimpleCourseGrade({ enrolment, terms }) {
    if (terms.length < 2 || !isAnyTermReleased(enrolment)) return null;

    const isFinal = getGradeStage(enrolment) === "final";
    const settings = getRuleSettings(enrolment.rule);
    const grade = calculateOfficialFinalGrade(enrolment, enrolment.rule);
    const { key, label } = getGradeStatus(settings, grade);

    return (
        <section
            aria-labelledby="course-grade"
            className="flex flex-col items-start gap-2 rounded-xl border border-border bg-card p-6 shadow-card"
        >
            <h2
                id="course-grade"
                className="m-0 flex items-center gap-2 type-section-title text-foreground"
            >
                {isFinal && <LockIcon aria-hidden="true" className="size-6 shrink-0" />}
                {isFinal ? "Final grade" : "Final grade so far"}
            </h2>
            <p className="m-0 flex flex-wrap items-center gap-3">
                <strong className="type-page-title text-foreground tabular-nums">
                    {showGrade(grade)}
                </strong>
                <DotBadge tone={key}>{STATUS_WORDS[key]}</DotBadge>
            </p>
            {key !== "none" && settings.descriptors.length > 0 && (
                <p className="m-0 type-body text-muted-foreground">
                    Your school calls this {label}.
                </p>
            )}
            <p className="m-0 type-body text-muted-foreground">From your teacher&apos;s scores.</p>
            {hasTaskCountedAsZero(enrolment, terms) && (
                <p className="m-0 type-body text-muted-foreground">{EMPTY_COUNTS_ZERO}</p>
            )}
            {!isFinal && (
                <p className="m-0 type-body text-muted-foreground">
                    It&apos;s final once every term is.
                </p>
            )}
        </section>
    );
}
