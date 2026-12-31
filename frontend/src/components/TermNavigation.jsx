// Term buttons shown at the top of Subject Detail and the Target Grade
// Sandbox.
import { SegmentedToggle } from "@/components/SegmentedToggle";
import { getStageLabel } from "@/lib/gradeStatus";
import { TERMS } from "@/lib/terms";
import { cn } from "@/lib/utils";

// termKey: "prelim" | "midterm" | "finals".
// onTermChange(termKey): called when a term button is pressed.
// note: optional text after the term buttons.
// className: extra classes. terms: the class's terms (getClassTerms; Prelim,
// Midterm and Finals by default). stages: optional, each term's getGradeStage,
// {prelim: "final"}: a released term says so beside its name (F27).
export function TermNavigation({
    termKey,
    onTermChange,
    note = null,
    className,
    terms = TERMS,
    stages,
}) {
    return (
        <div className={cn("mb-6 flex flex-wrap items-center gap-3", className)}>
            <SegmentedToggle
                label="Term"
                value={termKey}
                onChange={onTermChange}
                options={terms.map((term) => {
                    const status = getStageLabel(stages?.[term.key]);
                    return {
                        value: term.key,
                        label: status ? (
                            <>
                                {term.label} <span className="type-caption">{status}</span>
                            </>
                        ) : (
                            term.label
                        ),
                    };
                })}
            />
            {note && <span className="type-small text-muted-foreground">{note}</span>}
        </div>
    );
}
