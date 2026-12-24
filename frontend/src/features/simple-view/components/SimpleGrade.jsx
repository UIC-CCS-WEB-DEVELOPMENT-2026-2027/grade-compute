// The grade on Simple view's subject while scores are being entered (F29): one
// ring with my goal's marker, its status in words, and the grade with the
// student's own scores as a small line when it differs.
import { DotBadge } from "@/components/DotBadge";
import { GradeGauge } from "@/components/GradeGauge";
import { getMyOtherGrade, getShownGrade, getShownStatus, showGrade } from "@/lib/simpleView";
import { GRADE_WORDS, STATUS_WORDS } from "../lib/simpleText";

// goal: the term's target (F7).
export function SimpleGrade({ enrolment, termKey, goal }) {
    const { grade, source } = getShownGrade(enrolment, termKey);
    const { key, schoolLabel } = getShownStatus(enrolment, termKey);
    const whose = source ?? (enrolment.class.isProfessorsClass ? "teacher" : "mine");
    const other = getMyOtherGrade(enrolment, termKey);

    return (
        <section
            aria-label="My grade"
            className="flex flex-wrap items-center justify-center gap-x-10 gap-y-5 rounded-xl border border-border bg-card p-6 shadow-card"
        >
            <GradeGauge
                label={GRADE_WORDS[whose]}
                grade={grade}
                target={goal}
                decimals={1}
                tone={whose === "mine" ? "expected" : "official"}
                ariaDecimals={1}
            />
            <div className="flex flex-col items-start gap-2">
                <DotBadge tone={key}>{STATUS_WORDS[key]}</DotBadge>
                {schoolLabel && (
                    <p className="m-0 type-body text-muted-foreground">
                        Your school calls this {schoolLabel}.
                    </p>
                )}
                <p className="m-0 flex items-center gap-2 type-body font-semibold text-foreground">
                    <span
                        aria-hidden="true"
                        className="h-4 w-1.5 shrink-0 rounded-xs bg-highlight-strong"
                    />
                    <span>My goal: {showGrade(goal)}</span>
                </p>
                {other !== null && (
                    <p className="m-0 type-body text-muted-foreground tabular-nums">
                        {GRADE_WORDS.mine}: {showGrade(other)}
                    </p>
                )}
            </div>
        </section>
    );
}
