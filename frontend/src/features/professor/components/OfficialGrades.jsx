// A student's official grades in a class, one tile per term and the final one
// (spec/roles/professor.md §3), on the roster and for a student who left.
import { formatGrade } from "@/lib/format";
import { getGradeStatus, getRuleSettings } from "@/lib/ruleSettings";
import { getClassTerms } from "@/lib/terms";
import { cn } from "@/lib/utils";

// One official grade. The final one stands out, and one below the rule's
// passing grade has the warning tint, with the words for screen readers.
function GradeTile({ label, grade, isFinal, isBelow }) {
    return (
        <div
            className={cn(
                "flex flex-col gap-0.5 rounded-lg border border-border bg-muted px-3 py-2",
                isFinal && "border-primary/20 bg-secondary",
                isFinal && isBelow && "border-warning/35 bg-warning-soft",
            )}
        >
            <dt className="type-caption tracking-wide text-muted-foreground">
                {label.toUpperCase()}
            </dt>
            <dd
                className={cn(
                    "m-0 type-body font-semibold text-foreground",
                    isFinal && isBelow && "text-destructive",
                )}
            >
                {formatGrade(grade, { decimals: 1 })}
                {isFinal && isBelow && <span className="sr-only"> Below passing</span>}
            </dd>
        </div>
    );
}

// terms and final: getRosterRow's. schoolClass: the class, with its rule.
// className: layout only.
export function OfficialGrades({ terms, final, schoolClass, className }) {
    const settings = getRuleSettings(schoolClass.rule);
    const grades = [
        ...getClassTerms(schoolClass.gradingPeriods).map((term) => [term.label, terms[term.key]]),
        ["Final", final],
    ];
    return (
        <dl
            className={cn(
                "m-0 grid auto-cols-fr grid-cols-2 gap-2 sm:grid-flow-col sm:grid-cols-none",
                className,
            )}
        >
            {grades.map(([label, grade], index) => (
                <GradeTile
                    key={label}
                    label={label}
                    grade={grade}
                    isFinal={index === grades.length - 1}
                    isBelow={getGradeStatus(settings, grade).key === "below"}
                />
            ))}
        </dl>
    );
}
