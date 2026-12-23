// The sandbox's answer: the score needed on each remaining task, or that the
// target is reached, out of reach, already settled or can't be planned yet.
import { Card, CardContent } from "@/components/ui/card";
import { formatGrade } from "@/lib/format";
import { cn } from "@/lib/utils";
import { pluralTasks } from "../lib/pluralTasks";

// The result card's colours for each tone: the card, its answer, and its chips.
const RESULT_TONES = {
    required: {
        card: "border-0 bg-foreground text-card",
        accent: "text-highlight",
        chip: "bg-card/15",
    },
    reached: {
        card: "border-0 bg-success text-success-foreground",
        accent: "",
        chip: "bg-success-foreground/15",
    },
    impossible: {
        card: "border-warning/35 bg-warning-soft text-foreground",
        accent: "text-destructive",
        chip: "bg-card",
    },
    empty: {
        card: "border-0 bg-muted text-foreground shadow-none",
        accent: "",
        chip: "bg-card",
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
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                        <p
                            className={cn("m-0 type-body font-semibold", colors.accent)}
                            id="sandbox-result-label"
                        >
                            Your result · To reach {formatGrade(target)} in {termLabel}
                        </p>
                        {projected !== null && status !== "complete" && status !== "empty" && (
                            <p
                                className={cn(
                                    "m-0 flex flex-wrap gap-x-1.5 rounded-3xl px-3.5 py-1.5 type-small font-semibold",
                                    colors.chip,
                                )}
                            >
                                Projected {termLabel} grade
                                <strong>{formatGrade(projected)}</strong>
                            </p>
                        )}
                    </div>
                    <p className="m-0 mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <strong className={cn("type-page-title tabular-nums", colors.accent)}>
                            {headline}
                        </strong>
                        {status === "required" && (
                            <span className="type-body font-semibold">
                                needed on each remaining task
                            </span>
                        )}
                    </p>
                    <p className="m-0 mt-2 max-w-prose type-body">{message}</p>

                    {status === "required" && requiredCriteria.length > 0 && (
                        <ul
                            className="m-0 mt-5 flex list-none flex-wrap gap-2 p-0"
                            aria-label="Remaining tasks this applies to"
                        >
                            {requiredCriteria.map((criterion) => (
                                <li
                                    key={criterion.id}
                                    className={cn(
                                        "flex flex-wrap gap-x-2 rounded-lg px-3 py-1.5 type-small",
                                        colors.chip,
                                    )}
                                >
                                    <span>{criterion.path.join(" › ")}</span>
                                    <span className="font-semibold">
                                        {pluralTasks(criterion.slots)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>
        </section>
    );
}
