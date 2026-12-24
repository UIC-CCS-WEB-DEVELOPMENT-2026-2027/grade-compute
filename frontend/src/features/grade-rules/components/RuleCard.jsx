// One rule in the rules collection. The whole card opens the rule; the
// thumbnail shows the rule as a bar, pie chart, or table.
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DeleteRuleButton } from "./DeleteRuleButton";
import { RuleBar } from "./RuleBar";
import { RuleFormula } from "./RuleFormula";
import { RuleHierarchyTable } from "./RuleHierarchyTable";
import { RulePieChart } from "./RulePieChart";
import { ruleToTree } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { useRulesPath } from "@/features/grade-rules/hooks/useRulesPath";

// onDelete: left out for a rule the student can't change (a template, or a
// professor's class rule), which can only be duplicated.
// duplicating: a copy is being made, so Duplicate waits.
export function RuleCard({ rule, subjectCount, thumbnail, onDuplicate, onDelete, duplicating }) {
    const rulesPath = useRulesPath();
    const tree = ruleToTree(rule);
    const tags = rule.tags ?? [];
    const schools = rule.schools ?? [];

    return (
        <article className="flex min-w-0">
            <Card className="group/rule relative flex-1 gap-0 py-0 transition duration-200 hover:-translate-y-0.75 hover:border-primary hover:shadow-hover focus-within:-translate-y-0.75 focus-within:border-primary focus-within:shadow-hover has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-within:translate-y-0">
                <div className="flex flex-1 flex-col gap-3 p-(--card-spacing)">
                    <div
                        className={cn(
                            "flex min-h-41 items-center justify-center rounded-lg border border-border bg-muted p-4 transition-colors group-hover/rule:bg-secondary motion-reduce:transition-none",
                            thumbnail === "table" && "items-start",
                        )}
                    >
                        {thumbnail === "pie" && <RulePieChart tree={tree} size={132} />}
                        {thumbnail === "table" && <RuleHierarchyTable tree={tree} compact />}
                        {thumbnail === "bar" && <RuleBar tree={tree} />}
                    </div>
                    {(tags.length > 0 || rule.isTemplate) && (
                        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Tags">
                            {tags.map((tag) => (
                                <li key={tag}>
                                    <Badge variant="secondary">{tag}</Badge>
                                </li>
                            ))}
                            {rule.isTemplate && (
                                <li>
                                    <Badge className="bg-highlight text-foreground">Template</Badge>
                                </li>
                            )}
                        </ul>
                    )}
                    <h2 className="m-0 type-card-title">
                        {/* The link covers the whole card, so clicking anywhere opens the rule. */}
                        <Link
                            className="text-foreground no-underline transition-colors group-hover/rule:text-primary after:absolute after:inset-0 focus-visible:outline-none motion-reduce:transition-none"
                            to={`${rulesPath}/${rule.id}`}
                        >
                            {rule.ruleName}
                        </Link>
                    </h2>
                    {schools.length > 0 && (
                        <p className="m-0 type-small text-muted-foreground">
                            Used at {schools.join(", ")}
                        </p>
                    )}
                    <RuleFormula
                        rule={rule}
                        className="border-0 bg-transparent p-0 type-small text-muted-foreground"
                    />
                    <p className="m-0 mt-auto type-small font-semibold text-foreground">
                        {subjectCount === 0
                            ? "Not used by any subject"
                            : `Used by ${subjectCount} subject${subjectCount === 1 ? "" : "s"}`}
                    </p>
                </div>

                {/* Above the card link, so its buttons get the click. */}
                <footer className="relative z-(--z-raised) flex flex-wrap gap-2 border-0 border-t border-solid border-border px-(--card-spacing) py-3">
                    <Button
                        variant="outline"
                        size="sm"
                        className="hover:border-primary hover:bg-secondary hover:text-primary"
                        onClick={onDuplicate}
                        disabled={duplicating}
                    >
                        Duplicate
                    </Button>
                    {onDelete && <DeleteRuleButton size="sm" onClick={onDelete} />}
                </footer>
            </Card>
        </article>
    );
}
