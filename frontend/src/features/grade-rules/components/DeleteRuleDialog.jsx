// Delete flow for a rule (DELETE /api/rules/{id}): subjects that use the
// rule must move to another rule the student can use. The template rules
// always exist, so there is always one to choose (spec/api.md §5.5).
// rules: every rule the student can use. enrolments: their current
// subjects, for the tasks that would stop counting. onDeleted() runs once
// the API has deleted it. Render it only while it should be open.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { useApiAction } from "@/hooks/useApiAction";
import { getRuleSwitchImpact, getRuleUsage } from "@/lib/rules";
import { deleteRule } from "@/services/rules";
import { RuleDialog } from "./RuleDialog";
import { RuleSubjectList } from "./RuleSubjectList";
import { RuleWarning } from "./RuleWarning";

export function DeleteRuleDialog({ rule, rules, enrolments, onClose, onDeleted }) {
    const otherRules = (rules ?? []).filter((item) => item.id !== rule.id);
    const usage = getRuleUsage(rule);
    const [replacementId, setReplacementId] = useState(otherRules[0]?.id ?? null);
    const removal = useApiAction(deleteRule);

    const replacement = otherRules.find((item) => item.id === replacementId);
    const impact = usage.isUsed ? getRuleSwitchImpact(enrolments, rule, replacement) : null;
    const subjectCount = usage.classes.length;

    async function confirmDelete() {
        const result = await removal.run(rule.id, usage.isUsed ? replacementId : null);
        if (result.ok) onDeleted();
    }

    return (
        <RuleDialog
            eyebrow="Delete rule"
            dot="warning"
            title={<>Delete {rule.ruleName}?</>}
            onClose={() => {
                if (!removal.pending) onClose();
            }}
            actions={
                // Dark text on the coral fill (WCAG AA).
                <Button
                    className="bg-warning text-warning-foreground hover:bg-destructive hover:text-primary-foreground hover:shadow-card"
                    disabled={removal.pending}
                    onClick={confirmDelete}
                >
                    {removal.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {removal.pending ? "Deleting…" : "Delete rule"}
                </Button>
            }
        >
            {usage.isUsed ? (
                <>
                    <p className="m-0">
                        {subjectCount === 1 ? "1 subject uses" : `${subjectCount} subjects use`}{" "}
                        this rule:
                    </p>
                    <RuleSubjectList classes={usage.classes} />
                    {/* The label wraps the select, so its name stays as before. */}
                    <label className="flex flex-col gap-1.5 type-small text-muted-foreground">
                        Move these subjects to
                        <NativeSelect
                            className="w-full bg-card text-foreground"
                            value={replacementId ?? ""}
                            onChange={(event) => setReplacementId(Number(event.target.value))}
                        >
                            {otherRules.map((item) => (
                                <NativeSelectOption key={item.id} value={item.id}>
                                    {item.ruleName}
                                </NativeSelectOption>
                            ))}
                        </NativeSelect>
                    </label>
                    {impact?.lostTaskCount > 0 && (
                        <RuleWarning>
                            {impact.lostTaskCount} recorded task
                            {impact.lostTaskCount === 1 ? "" : "s"} in{" "}
                            {impact.lostTasks.map((item) => item.name).join(", ")} won&apos;t count
                            under the new rule, because it has no matching criteria. The tasks stay
                            saved.
                        </RuleWarning>
                    )}
                </>
            ) : (
                <p className="m-0">No subjects use this rule. Deleting it can&apos;t be undone.</p>
            )}
            <ServerStartingNotice show={removal.isSlow} className="m-0" />
            {removal.error && (
                <RuleWarning role="alert">
                    {removal.error.fieldErrors.replacementRuleId ?? removal.error.message}
                </RuleWarning>
            )}
        </RuleDialog>
    );
}
