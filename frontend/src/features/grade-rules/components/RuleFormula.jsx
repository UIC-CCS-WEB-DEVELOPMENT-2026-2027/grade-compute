// Formula text for a rule.
// Pass "tree" while editing (updates live) or "rule" for a saved rule.
// className: changes to the boxed look (a rule card shows it as plain text).
import { getFormulaText, getRuleFormulaText } from "@/lib/rules";
import { cn } from "@/lib/utils";

export function RuleFormula({ tree, rule, className }) {
    const text = tree ? getFormulaText(tree) : getRuleFormulaText(rule);

    return (
        <p
            className={cn(
                "m-0 rounded-lg border border-primary/20 bg-secondary px-4 py-3 type-body text-foreground tabular-nums",
                className,
            )}
        >
            {text}
        </p>
    );
}
