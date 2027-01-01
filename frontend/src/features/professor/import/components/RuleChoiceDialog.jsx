// What is chosen before a rule is made from the file being imported
// (spec/roles/professor.md §12, T-JM-226): one of the professor's rules that
// already gives the same grades, or the sheet to follow when they are graded
// differently.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RuleChoices } from "@/features/grade-rules/components/RuleChoices";
import { RuleDialog } from "@/features/grade-rules/components/RuleDialog";
import { SameRuleNote } from "@/features/grade-rules/components/SameRuleNote";

// question: useRuleFromImport's. onPick(rule): a saved rule. onClose().
export function RuleChoiceDialog({ question, onPick, onClose }) {
    const { choices, sameRule, start } = question;
    const [chosen, setChosen] = useState(choices.length === 1 ? 0 : null);
    const same = chosen === null ? null : sameRule(chosen);
    return (
        <RuleDialog
            eyebrow="Import from a file"
            title="Make a rule from this file"
            onClose={onClose}
            actions={
                same ? (
                    <>
                        <Button variant="outline" onClick={() => start(chosen)}>
                            Make a new one
                        </Button>
                        <Button onClick={() => onPick(same)}>Choose it</Button>
                    </>
                ) : (
                    <Button onClick={() => start(chosen)} disabled={chosen === null}>
                        Continue
                    </Button>
                )
            }
        >
            {choices.length > 1 && (
                <RuleChoices choices={choices} chosen={chosen} onChoose={setChosen} />
            )}
            <div role="status" className="empty:hidden">
                {same && <SameRuleNote ruleName={same.ruleName} />}
            </div>
        </RuleDialog>
    );
}
