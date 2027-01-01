// Back from making a rule during an import: whether the class should use it
// (spec/roles/professor.md §12, T-JM-226). It changes the class through the same
// request as Class settings; then the import goes on with the same file.
import { useState } from "react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { plural } from "@/features/professor/lib/record";
import { useApiAction } from "@/hooks/useApiAction";
import { updateClass } from "@/services/classes";

// rule: { id, ruleName }. schoolClass: { id, name, updatedAt, roster, savedCells }.
// onClassChange(class): the class as the API has it now. onClose(). finalFocus:
// where the focus goes then, as no button opened it. Render it only while it
// should be open.
export function ImportRuleQuestion({ rule, schoolClass, onClassChange, onClose, finalFocus }) {
    const { id, name, updatedAt, roster, savedCells } = schoolClass;
    const save = useApiAction(() => updateClass(id, { computationRuleId: rule.id }, updatedAt));
    const [error, setError] = useState("");
    const hasScores = Object.values(savedCells).some(({ saved }) => saved !== null);

    async function applyRule() {
        setError("");
        const result = await save.run();
        if (result.ok) {
            onClassChange(result.data);
            onClose();
        } else if (result.error?.status === 409 && result.error.current) {
            onClassChange(result.error.current);
            setError("This class was changed since you opened it. Choose again.");
        } else if (result.error) setError(result.error.message);
    }

    return (
        <AlertDialog open onOpenChange={(open) => !open && !save.pending && onClose()}>
            <AlertDialogContent finalFocus={finalFocus}>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        Use {rule.ruleName} for {name}?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {hasScores
                            ? `The grades of its ${plural(roster.length, "student")} will be worked out with ${rule.ruleName}. Tasks under criteria the new rule doesn't have stay saved but don't count.`
                            : "Your import goes on with the same file either way."}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <p role="alert" className="m-0 type-small text-destructive empty:hidden">
                    {error}
                </p>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={save.pending}>
                        Keep the class&apos;s rule
                    </AlertDialogCancel>
                    <AlertDialogAction disabled={save.pending} onClick={applyRule}>
                        {save.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        Use this rule
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
