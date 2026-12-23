// "Finalize grades" on the Final grades tab (spec/roles/professor.md §15,
// T-JM-120): what it locks, before it does.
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

// schoolClass: the class. unsavedCount: the class record's unsaved changes.
// unansweredCount: its students' questions without a reply (§16).
// action: useApiAction's finalize. onConfirm(). onClose().
export function FinalizeGradesDialog({
    schoolClass,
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
                    <AlertDialogTitle>Finalize these grades?</AlertDialogTitle>
                    <AlertDialogDescription>
                        {`This locks the final grades of ${schoolClass.subjectCode} ${schoolClass.programSection}. Students see them as final.`}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <UnsavedNote count={unsavedCount} />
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
                        {action.pending ? "Finalizing…" : "Finalize grades"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
