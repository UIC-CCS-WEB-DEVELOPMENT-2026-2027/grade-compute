// Reject a verification request with a note (spec/roles/admin.md §5, T-JM-72):
// the student's subject stays usable, marked "Not verified", and they see the
// note on My Subjects.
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
import { rejectVerificationRequest } from "@/services/admin";

const NOTE_MAX = 200;

// request: the request to reject, or null (closed). onClose(). onRejected(request).
export function RejectRequestDialog({ request, onClose, onRejected }) {
    const id = useId();
    const [note, setNote] = useState("");
    const [error, setError] = useState("");
    const reject = useApiAction((text) => rejectVerificationRequest(request.id, text));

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
        if (!text) return setError("Write a note for the student.");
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
        <Dialog open={request !== null} onOpenChange={(open) => !open && close()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Reject {request?.subjectCode}?</DialogTitle>
                    <DialogDescription>
                        {request?.student.name}&apos;s subject stays usable, marked &quot;Not
                        verified&quot;. They see your note.
                    </DialogDescription>
                </DialogHeader>
                <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
                    <Field data-invalid={Boolean(error)}>
                        <FieldLabel htmlFor={`${id}-note`}>Note for the student</FieldLabel>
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
