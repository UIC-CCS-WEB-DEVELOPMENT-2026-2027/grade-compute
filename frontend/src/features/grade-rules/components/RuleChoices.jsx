// Which sheet a rule from a file follows, when they are graded differently
// (spec/roles/professor.md §12). choices: readRules'. chosen: the index of one, or
// null. onChoose(index).
import { useId } from "react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { formatList } from "@/lib/format";
import { formatPercent } from "@/lib/rules";

// "Quizzes 40%, Exam 60%"
const describeTree = (tree) =>
    tree.children.map(({ name, share }) => `${name} ${formatPercent(share)}`).join(", ");

export function RuleChoices({ choices, chosen, onChoose }) {
    const id = useId();
    return (
        <div className="flex flex-col gap-2">
            <p id={`${id}-which`} className="m-0 type-small font-semibold text-foreground">
                Your sheets are graded differently. Which one should the rule follow?
            </p>
            <RadioGroup
                aria-labelledby={`${id}-which`}
                value={chosen === null ? null : String(chosen)}
                onValueChange={(value) => onChoose(Number(value))}
            >
                {choices.map(({ labels, tree }, index) => (
                    <Label
                        key={labels[0]}
                        className="min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-input px-4 py-2.5 font-normal transition-colors hover:border-primary has-data-checked:border-primary has-data-checked:bg-secondary"
                    >
                        <RadioGroupItem value={String(index)} className="mt-0.5" />
                        <span className="flex min-w-0 flex-col gap-0.5 type-small wrap-anywhere">
                            <strong className="font-semibold text-foreground">
                                {formatList(labels)}
                            </strong>
                            <span className="text-muted-foreground">{describeTree(tree)}</span>
                        </span>
                    </Label>
                ))}
            </RadioGroup>
        </div>
    );
}
