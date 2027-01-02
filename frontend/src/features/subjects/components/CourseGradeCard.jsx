// The course's final grade beside a class's terms (F27, T-JM-210), once one of
// them is released: the official grade so far, then each term's own, with the
// status of a released one. It is final once every term is.
import { GradeStageBadge } from "@/components/GradeStageBadge";
import { formatGrade } from "@/lib/format";
import { calculateOfficialFinalGrade, calculateOfficialGrade } from "@/lib/grades";
import { getGradeStage, isAnyTermReleased } from "@/lib/gradeStatus";
import { EMPTY_COUNTS_ZERO, hasTaskCountedAsZero } from "../lib/emptyTasks";
import { ReleasedGradeCard } from "./ReleasedGradeCard";

const TITLES = {
    entering: "Final grade so far",
    review: "Final grade, under review",
    final: "Final grade",
};

// enrolment: the subject. terms: its class's. Nothing shows with one period,
// whose one term is the course.
export function CourseGradeCard({ enrolment, terms }) {
    if (terms.length < 2 || !isAnyTermReleased(enrolment)) return null;

    // The whole class's: every term released, or every term final.
    const stage = getGradeStage(enrolment);
    const { rule } = enrolment;

    return (
        <ReleasedGradeCard
            title={TITLES[stage]}
            isLocked={stage === "final"}
            grade={calculateOfficialFinalGrade(enrolment, rule)}
            rule={rule}
            className="mt-6"
            notes={
                <p className="m-0 max-w-prose type-small text-muted-foreground">
                    From your professor&apos;s official scores.
                    {hasTaskCountedAsZero(enrolment, terms) && ` ${EMPTY_COUNTS_ZERO}`}
                </p>
            }
        >
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {terms.map((term) => (
                    <li
                        key={term.key}
                        className="flex min-w-32 flex-1 flex-col items-start gap-1 rounded-lg border border-border bg-muted px-3 py-2.5"
                    >
                        <span className="type-small text-muted-foreground">{term.label}</span>
                        <span className="type-card-title text-foreground tabular-nums">
                            {formatGrade(calculateOfficialGrade(enrolment, term.key, rule))}
                        </span>
                        <GradeStageBadge stage={getGradeStage(enrolment, term.key)} />
                    </li>
                ))}
            </ul>
            {stage !== "final" && (
                <p className="m-0 type-small text-muted-foreground">
                    It&apos;s final once every term is.
                </p>
            )}
        </ReleasedGradeCard>
    );
}
