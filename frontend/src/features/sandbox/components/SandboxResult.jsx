// The sandbox's answer: the score needed on each remaining task, or that the
// target is reached, out of reach, already settled or can't be planned yet.
import { Card, CardContent } from "@/components/ui/card";
import { formatGrade } from "@/lib/format";
import { cn } from "@/lib/utils";
import { pluralTasks } from "../lib/pluralTasks";

// The result card's colours for each tone: the card, and its divider lines.
const RESULT_TONES = {
    required: {
        card: "border-0 bg-primary text-primary-foreground",
        line: "border-primary-foreground/20",
    },
    reached: {
        card: "border-0 bg-success text-success-foreground",
        line: "border-success-foreground/20",
    },
    impossible: {
        card: "border-warning/35 bg-warning-soft text-foreground",
        line: "border-warning/35",
    },
    empty: {
        card: "border-0 bg-muted text-foreground shadow-none",
        line: "border-border",
    },
};

// plan: from getSandboxPlan. termLabel: the term's name.
export function SandboxResult({ plan, termLabel }) {
    const { status, target, required, projected, best, requiredSlots, criteria } = plan;
    const requiredCriteria = criteria.filter(
        (criterion) => criterion.counted && criterion.usesRequired,
    );

    let tone = "required";
    let headline = formatGrade(required);
    let message = `Score at least ${formatGrade(required)} on each of your ${pluralTasks(requiredSlots)} left this term.`;
    if (status === "impossible") {
        tone = "impossible";
        headline = "Out of reach";
        message = `Even 100% on every remaining task gives ${formatGrade(best)}. Try a lower target, or add upcoming tasks if there are more.`;
    } else if (status === "reached") {
        tone = "reached";
        headline = "Reached";
        message = `You reach ${formatGrade(target)} even with 0% on the remaining tasks.`;
    } else if (status === "complete") {
        tone = projected >= target ? "reached" : "impossible";
        headline = formatGrade(projected);
        message = `No task is left to plan. This is your projected ${termLabel} grade, using your scores and expected percentages.`;
    } else if (status === "empty") {
        tone = "empty";
        headline = "—";
        message = "Add upcoming tasks below to see the score you need.";
    }

    const colors = RESULT_TONES[tone];

    return (
        <section aria-labelledby="sandbox-result-label" aria-live="polite">
            <Card className={cn("gap-0 shadow-hover", colors.card)}>
                <CardContent>
                    <p
                        className="m-0 type-small tracking-wider uppercase"
                        id="sandbox-result-label"
                    >
                        Your result · To reach {formatGrade(target)} in {termLabel}
                    </p>
                    <p className="m-0 mt-1.5 type-page-title tabular-nums">{headline}</p>
                    {status === "required" && (
                        <p className="m-0 mt-1 type-body font-semibold">
                            needed on each remaining task
                        </p>
                    )}
                    <p className="m-0 mt-3 type-small">{message}</p>

                    {status === "required" && requiredCriteria.length > 0 && (
                        <ul
                            className={cn(
                                "m-0 mt-4 list-none border-0 border-t border-solid p-0 pt-3 type-small",
                                colors.line,
                            )}
                            aria-label="Remaining tasks this applies to"
                        >
                            {requiredCriteria.map((criterion) => (
                                <li
                                    key={criterion.id}
                                    className="flex justify-between gap-3 py-0.5"
                                >
                                    <span>{criterion.path.join(" › ")}</span>
                                    <span className="shrink-0 font-semibold">
                                        {pluralTasks(criterion.slots)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}

                    {projected !== null && status !== "complete" && status !== "empty" && (
                        <p
                            className={cn(
                                "m-0 mt-4 flex items-baseline justify-between gap-3 border-0 border-t border-solid pt-3 type-small",
                                colors.line,
                            )}
                        >
                            Projected {termLabel} grade
                            <strong className="type-section-title leading-none">
                                {formatGrade(projected)}
                            </strong>
                        </p>
                    )}
                </CardContent>
            </Card>
        </section>
    );
}
