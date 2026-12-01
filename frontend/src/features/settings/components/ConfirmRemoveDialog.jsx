// The confirmation before removing a guardian's details or a parent link in
// Settings, "Parents and guardians" (spec/roles/parent.md §2). It follows the
// sidebar's Remove subject dialog: it stays open, with the API's message,
// if the remove fails, and can't be closed while the remove is on its way.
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
import { ServerStartingNotice } from "@/components/ServerStartingNotice";

// open: whether it shows. title, description: what will be removed.
// action: the useApiAction of the remove. onConfirm(): runs it.
// onClose(): closes the dialog (not while the remove is on its way).
export function ConfirmRemoveDialog({ open, title, description, action, onConfirm, onClose }) {
    function close() {
        if (action.pending) return;
        action.clearError();
        onClose();
    }

    return (
        <AlertDialog open={open} onOpenChange={(next) => !next && close()}>
            <AlertDialogContent onOverlayClick={close}>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{description}</AlertDialogDescription>
                    {action.error && (
                        <p role="alert" className="m-0 type-small text-destructive">
                            {action.error.message}
                        </p>
                    )}
                    <ServerStartingNotice show={action.isSlow} className="m-0" />
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={action.pending}>No, keep it</AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        disabled={action.pending}
                        onClick={onConfirm}
                    >
                        {action.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {action.pending ? "Removing…" : "Yes, remove"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
