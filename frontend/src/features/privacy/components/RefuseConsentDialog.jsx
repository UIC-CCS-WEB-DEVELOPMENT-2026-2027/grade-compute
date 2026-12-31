// Asks once more before a parent or guardian doesn't agree, or takes their agreement
// back (F31, T-JM-128): the student's account closes. It stays open, with the reason,
// if that can't be saved, and can't be closed while it is on its way.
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

// student: their name. hasAgreed: this takes an agreement back. refuse: the
// useApiAction. onConfirm(), onClose().
export function RefuseConsentDialog({ open, student, hasAgreed, refuse, onConfirm, onClose }) {
    function close() {
        if (refuse.pending) return;
        refuse.clearError();
        onClose();
    }

    return (
        <AlertDialog open={open} onOpenChange={(next) => !next && close()}>
            <AlertDialogContent onOverlayClick={close}>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {hasAgreed ? "Take back your agreement?" : "You don't agree?"}
                    </AlertDialogTitle>
                    <AlertDialogDescription className="wrap-anywhere">
                        {hasAgreed
                            ? `${student}'s account closes now. It is deleted after 30 days, unless a parent or guardian agrees again.`
                            : `${student} can't use CompUGrade without your agreement. Their account closes and is deleted.`}
                    </AlertDialogDescription>
                    {refuse.error && (
                        <p role="alert" className="m-0 type-small text-destructive">
                            {refuse.error.message}
                        </p>
                    )}
                    <ServerStartingNotice show={refuse.isSlow} className="m-0" />
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={refuse.pending}>Go back</AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        disabled={refuse.pending}
                        onClick={onConfirm}
                    >
                        {refuse.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {refuse.pending ? "Saving…" : hasAgreed ? "Take it back" : "I don't agree"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
