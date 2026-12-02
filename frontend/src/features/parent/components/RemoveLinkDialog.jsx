// The confirmation before a parent removes the link with a student
// (spec/roles/parent.md §2, §3, T-JM-77). It stays open with the API's message
// if the remove fails, and can't be closed while it's on its way.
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
import { useApiAction } from "@/hooks/useApiAction";
import { removeParentLink } from "@/services/profile";

// link: the approved link to remove, or null when the dialog is closed.
// onClose(): closes it, after a remove or on Keep it.
export function RemoveLinkDialog({ link, onClose }) {
    const remove = useApiAction(removeParentLink);

    function close() {
        if (remove.pending) return;
        remove.clearError();
        onClose();
    }

    async function confirm() {
        const result = await remove.run(link.id);
        if (result.ok) onClose();
    }

    return (
        <AlertDialog open={link !== null} onOpenChange={(open) => !open && close()}>
            <AlertDialogContent onOverlayClick={close}>
                <AlertDialogHeader>
                    <AlertDialogTitle>Remove the link with {link?.student.name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                        You won&apos;t see their grades any more. To follow them again, send a new
                        request.
                    </AlertDialogDescription>
                    {remove.error && (
                        <p role="alert" className="m-0 type-small text-destructive">
                            {remove.error.message}
                        </p>
                    )}
                    <ServerStartingNotice show={remove.isSlow} className="m-0" />
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={remove.pending}>Keep it</AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        disabled={remove.pending}
                        onClick={confirm}
                    >
                        {remove.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {remove.pending ? "Removing…" : "Remove link"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
