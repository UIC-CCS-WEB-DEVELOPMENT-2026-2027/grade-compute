// Fix a subject's code or name (spec/roles/admin.md §7, T-JM-74): the change
// shows on every class of that subject, and two subjects can't end up with the
// same code and name. The API's messages show under the fields.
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { updateSubject } from "@/services/admin";

// subject: { id, subjectCode, subjectName, classCount } or null (closed).
// onClose(). onSaved(subject).
export function EditSubjectDialog({ subject, onClose, onSaved }) {
    const save = useApiAction((fields) => updateSubject(subject.id, fields));

    return (
        <Dialog
            open={subject !== null}
            onOpenChange={(open) => {
                if (open || save.pending) return;
                save.clearError();
                onClose();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Edit {subject?.subjectCode}</DialogTitle>
                    <DialogDescription>
                        The change shows on{" "}
                        {subject?.classCount === 1
                            ? "its 1 class"
                            : `all ${subject?.classCount ?? 0} of its classes`}
                        .
                    </DialogDescription>
                </DialogHeader>
                {subject && (
                    <EditSubjectForm
                        key={subject.id}
                        subject={subject}
                        save={save}
                        onClose={onClose}
                        onSaved={onSaved}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}

function EditSubjectForm({ subject, save, onClose, onSaved }) {
    const id = useId();
    const [fields, setFields] = useState({
        subjectCode: subject.subjectCode,
        subjectName: subject.subjectName,
    });
    const [errors, setErrors] = useState({});

    function change(name, value) {
        setFields((previous) => ({ ...previous, [name]: value }));
        setErrors({});
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (save.pending) return;
        const missing = {};
        if (!fields.subjectCode.trim()) missing.subjectCode = "Enter the subject code.";
        if (!fields.subjectName.trim()) missing.subjectName = "Enter the subject name.";
        if (Object.keys(missing).length > 0) return setErrors(missing);
        const result = await save.run(fields);
        if (result.ok) onSaved(result.data);
        else if (result.error) {
            const { fieldErrors, message } = result.error;
            setErrors(Object.keys(fieldErrors ?? {}).length > 0 ? fieldErrors : { form: message });
        }
    }

    const field = (name, label, maxLength) => (
        <Field data-invalid={Boolean(errors[name])}>
            <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
            <Input
                id={`${id}-${name}`}
                value={fields[name]}
                maxLength={maxLength}
                autoComplete="off"
                aria-invalid={Boolean(errors[name])}
                aria-describedby={errors[name] ? `${id}-${name}-error` : undefined}
                onChange={(event) => change(name, event.target.value)}
            />
            {errors[name] && <FieldError id={`${id}-${name}-error`}>{errors[name]}</FieldError>}
        </Field>
    );

    return (
        <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            {field("subjectCode", "Subject code", 20)}
            {field("subjectName", "Subject name", 100)}
            {errors.form && <FieldError>{errors.form}</FieldError>}
            <ServerStartingNotice show={save.isSlow} className="m-0 empty:hidden" />
            <DialogFooter>
                <Button type="button" variant="outline" disabled={save.pending} onClick={onClose}>
                    Cancel
                </Button>
                <Button type="submit" disabled={save.pending}>
                    {save.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    Save subject
                </Button>
            </DialogFooter>
        </form>
    );
}
