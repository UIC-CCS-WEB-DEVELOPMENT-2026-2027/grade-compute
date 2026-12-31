// "Finalize grades" on the Final grades tab (spec/roles/professor.md §15,
// T-JM-120, T-JM-211), for one term: what it locks, before it does.
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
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
import { countQuestions } from "@/lib/questions";
import { UnsavedNote } from "@/features/professor/components/UnsavedNote";

// schoolClass: the class. termName: the term that is finalized, or null with
// one period. label: the confirming button's words, the card's. isLastTerm:
// every other term is finalized already. unsavedCount: the class record's
// unsaved changes in the term. unansweredCount: its students' questions about
// it without a reply (§16). action: useApiAction's finalize. onConfirm().
// onClose().
export function FinalizeGradesDialog({
    schoolClass,
    termName = null,
    label,
    isLastTerm = false,
    unsavedCount,
    unansweredCount = 0,
    action,
    onConfirm,
    onClose,
}) {
    return (
        <AlertDialog open onOpenChange={(open) => !open && !action.pending && onClose()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Finalize {termName ?? "these grades"}?</AlertDialogTitle>
                    <AlertDialogDescription>
                        {`This locks the ${termName ?? "final"} grades of ${schoolClass.subjectCode} ${schoolClass.programSection}. Students see them as final.`}
                        {isLastTerm && " Every term is then final, so the final grade is too."}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <UnsavedNote count={unsavedCount} termName={termName} />
                {unansweredCount > 0 && (
                    <p className="m-0 type-small font-semibold text-foreground">
                        {countQuestions(unansweredCount)} {unansweredCount === 1 ? "has" : "have"}{" "}
                        no reply yet. {unansweredCount === 1 ? "It" : "They"} will be closed.
                    </p>
                )}
                {action.error && (
                    <p role="alert" className="m-0 type-small text-destructive">
                        {action.error.message}
                    </p>
                )}
                <ServerStartingNotice show={action.isSlow} className="m-0" />
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={action.pending}>Not yet</AlertDialogCancel>
                    <AlertDialogAction disabled={action.pending} onClick={onConfirm}>
                        {action.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {action.pending ? "Finalizing…" : label}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
