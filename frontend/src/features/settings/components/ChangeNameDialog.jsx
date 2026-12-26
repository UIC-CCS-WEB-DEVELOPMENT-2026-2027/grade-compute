// Asked before a verified professor's new name is saved (F14, T-JM-171): they
// have to be verified again.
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

// onKeep(): the name stays as it was. onChange(): saves the new one.
export function ChangeNameDialog({ open, onKeep, onChange, onClose }) {
    return (
        <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Change your name?</AlertDialogTitle>
                    <AlertDialogDescription>
                        You&apos;ll be shown as not verified until you type the professor code
                        again.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel onClick={onKeep}>Keep my name</AlertDialogCancel>
                    <AlertDialogAction onClick={onChange}>Change name</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
