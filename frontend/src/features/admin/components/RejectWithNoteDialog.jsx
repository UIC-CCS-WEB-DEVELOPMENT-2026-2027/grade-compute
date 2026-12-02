// Reject a request with a note (spec/roles/admin.md §5, §8, T-JM-72, T-JM-75):
// a verification request's note is for the student, a parent link's for the
// parent. The note is required, up to 200 characters, counted under it.
import { useId, useState } from "react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useApiAction } from "@/hooks/useApiAction";

const NOTE_MAX = 200;

// open; title and description; reader: who sees the note ("student" or
// "parent"); reject(note): the call, resolving to the decided request.
// onClose(). onRejected(request).
export function RejectWithNoteDialog({
    open,
    title,
    description,
    reader,
    reject: rejectCall,
    onClose,
    onRejected,
}) {
    const id = useId();
    const [note, setNote] = useState("");
    const [error, setError] = useState("");
    const reject = useApiAction(rejectCall);

    function close() {
        if (reject.pending) return;
        setNote("");
        setError("");
        onClose();
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (reject.pending) return;
        const text = note.trim();
        if (!text) return setError(`Write a note for the ${reader}.`);
        const result = await reject.run(text);
        if (result.ok) {
            setNote("");
            onRejected(result.data);
        } else if (result.error) {
            const { fieldErrors, apiMessage, message } = result.error;
            setError(fieldErrors?.note ?? apiMessage ?? message);
        }
    }

    return (
        <Dialog open={open} onOpenChange={(next) => !next && close()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
                    <Field data-invalid={Boolean(error)}>
                        <FieldLabel htmlFor={`${id}-note`}>Note for the {reader}</FieldLabel>
                        <Textarea
                            id={`${id}-note`}
                            value={note}
                            rows={3}
                            maxLength={NOTE_MAX}
                            aria-invalid={Boolean(error)}
                            aria-describedby={`${id}-count${error ? ` ${id}-error` : ""}`}
                            onChange={(event) => {
                                setNote(event.target.value);
                                setError("");
                            }}
                        />
                        <FieldDescription id={`${id}-count`}>
                            {note.length} of {NOTE_MAX} characters
                        </FieldDescription>
                        {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
                    </Field>
                    <ServerStartingNotice show={reject.isSlow} className="m-0 empty:hidden" />
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={reject.pending}
                            onClick={close}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" variant="destructive" disabled={reject.pending}>
                            {reject.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            Reject request
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
