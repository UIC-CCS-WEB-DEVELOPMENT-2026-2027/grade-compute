// "Reopen grades" on the Final grades tab (spec/roles/professor.md §15,
// T-JM-120, T-JM-211): a finalized term goes back under review, with a reason
// the class's students see. The browser checks the reason first, in the API's words.
import { useId, useState } from "react";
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
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

const MAX = 200;

// termName: the term that is reopened, or null with one period. label: the
// confirming button's words, the card's. action: useApiAction's reopen.
// onConfirm(reason). onClose().
export function ReopenGradesDialog({ termName = null, label, action, onConfirm, onClose }) {
    const id = useId();
    const [reason, setReason] = useState("");
    const [missing, setMissing] = useState(false);
    const reasonError = missing
        ? "Give the reason. Your students see it."
        : action.error?.fieldErrors.reason;
    const otherError = action.error && !action.error.fieldErrors.reason && action.error.message;

    function handleConfirm() {
        const text = reason.trim();
        setMissing(!text);
        if (text) onConfirm(text);
    }

    return (
        <AlertDialog open onOpenChange={(open) => !open && !action.pending && onClose()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Reopen {termName ?? "these grades"}?</AlertDialogTitle>
                    <AlertDialogDescription>
                        {termName ? "Its grades" : "They"} go back under review: you can change
                        scores again, and your students see that their grades aren't final any more.
                        Finalize them again when you're done.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <Field data-invalid={Boolean(reasonError)}>
                    <FieldLabel htmlFor={`${id}-reason`}>Reason</FieldLabel>
                    <Textarea
                        id={`${id}-reason`}
                        maxLength={MAX}
                        value={reason}
                        aria-invalid={Boolean(reasonError)}
                        aria-describedby={`${id}-help ${id}-class${reasonError ? ` ${id}-error` : ""}`}
                        onChange={(event) => {
                            setReason(event.target.value);
                            setMissing(false);
                            action.clearError();
                        }}
                    />
                    <FieldDescription id={`${id}-help`}>
                        Your students see it with the date. Up to {MAX} characters.
                    </FieldDescription>
                    <FieldDescription id={`${id}-class`}>
                        The whole class sees the reason, so don't name a student.
                    </FieldDescription>
                    {reasonError && <FieldError id={`${id}-error`}>{reasonError}</FieldError>}
                </Field>
                {otherError && (
                    <p role="alert" className="m-0 type-small text-destructive">
                        {otherError}
                    </p>
                )}
                <ServerStartingNotice show={action.isSlow} className="m-0" />
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={action.pending}>Keep them final</AlertDialogCancel>
                    <AlertDialogAction disabled={action.pending} onClick={handleConfirm}>
                        {action.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {action.pending ? "Reopening…" : label}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
