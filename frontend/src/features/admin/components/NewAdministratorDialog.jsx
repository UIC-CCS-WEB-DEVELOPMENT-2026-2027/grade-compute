// A new administrator (spec/roles/admin.md §1, §4, T-JM-73): name, email and a
// temporary password that follows F1's rules. They must choose a new password
// when they first sign in. The API's messages show under each field.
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
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { createAdministrator } from "@/services/admin";

const EMPTY = { name: "", email: "", temporaryPassword: "" };

// open, onClose(), onCreated(user).
export function NewAdministratorDialog({ open, onClose, onCreated }) {
    const id = useId();
    const [fields, setFields] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const create = useApiAction(createAdministrator);

    function close() {
        if (create.pending) return;
        setFields(EMPTY);
        setErrors({});
        onClose();
    }

    function change(name, value) {
        setFields((previous) => ({ ...previous, [name]: value }));
        setErrors((previous) => ({ ...previous, [name]: undefined, form: undefined }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (create.pending) return;
        const missing = {};
        if (!fields.name.trim()) missing.name = "Full name is required.";
        if (!fields.email.trim()) missing.email = "Email is required.";
        if (!fields.temporaryPassword) missing.temporaryPassword = "Password is required.";
        if (Object.keys(missing).length > 0) return setErrors(missing);
        const result = await create.run(fields);
        if (result.ok) {
            setFields(EMPTY);
            onCreated(result.data);
        } else if (result.error) {
            const { fieldErrors, message } = result.error;
            setErrors(Object.keys(fieldErrors ?? {}).length > 0 ? fieldErrors : { form: message });
        }
    }

    const field = (name, label, props, description) => (
        <Field data-invalid={Boolean(errors[name])}>
            <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
            <Input
                id={`${id}-${name}`}
                value={fields[name]}
                autoComplete="off"
                aria-invalid={Boolean(errors[name])}
                aria-describedby={errors[name] ? `${id}-${name}-error` : undefined}
                onChange={(event) => change(name, event.target.value)}
                {...props}
            />
            {description && <FieldDescription>{description}</FieldDescription>}
            {errors[name] && <FieldError id={`${id}-${name}-error`}>{errors[name]}</FieldError>}
        </Field>
    );

    return (
        <Dialog open={open} onOpenChange={(next) => !next && close()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>New administrator</DialogTitle>
                    <DialogDescription>
                        Give them the temporary password yourself. They choose their own when they
                        first sign in.
                    </DialogDescription>
                </DialogHeader>
                <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
                    {field("name", "Full name", { maxLength: 100 })}
                    {field("email", "Email", { type: "email", maxLength: 255 })}
                    {field(
                        "temporaryPassword",
                        "Temporary password",
                        { spellCheck: false },
                        "At least 8 characters, with an uppercase letter, a number and a special character.",
                    )}
                    {errors.form && <FieldError>{errors.form}</FieldError>}
                    <ServerStartingNotice show={create.isSlow} className="m-0 empty:hidden" />
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={create.pending}
                            onClick={close}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={create.pending}>
                            {create.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            Create administrator
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
