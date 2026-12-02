// A temporary password for an account (spec/roles/admin.md §4, T-JM-73): it
// follows F1's rules, the person must choose a new one when they next sign in,
// and every session of theirs is signed out. The activity log records only that
// one was set.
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
import { setTemporaryPassword } from "@/services/admin";

// account: { id, name } or null (closed). onClose(). onSet().
export function TemporaryPasswordDialog({ account, onClose, onSet }) {
    const id = useId();
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const save = useApiAction((value) => setTemporaryPassword(account.id, value));

    function close() {
        if (save.pending) return;
        setPassword("");
        setError("");
        onClose();
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (save.pending) return;
        if (!password) return setError("Password is required.");
        const result = await save.run(password);
        if (result.ok) {
            setPassword("");
            onSet();
        } else if (result.error) {
            setError(result.error.fieldErrors?.password ?? result.error.message);
        }
    }

    return (
        <Dialog open={account !== null} onOpenChange={(open) => !open && close()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Temporary password for {account?.name}</DialogTitle>
                    <DialogDescription>
                        They are signed out everywhere, and must choose a new password when they
                        next sign in. Give it to them yourself.
                    </DialogDescription>
                </DialogHeader>
                <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
                    <Field data-invalid={Boolean(error)}>
                        <FieldLabel htmlFor={`${id}-password`}>Temporary password</FieldLabel>
                        <Input
                            id={`${id}-password`}
                            value={password}
                            autoComplete="off"
                            spellCheck={false}
                            aria-invalid={Boolean(error)}
                            aria-describedby={error ? `${id}-error` : undefined}
                            onChange={(event) => {
                                setPassword(event.target.value);
                                setError("");
                            }}
                        />
                        <FieldDescription>
                            At least 8 characters, with an uppercase letter, a number and a special
                            character.
                        </FieldDescription>
                        {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
                    </Field>
                    <ServerStartingNotice show={save.isSlow} className="m-0 empty:hidden" />
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={save.pending}
                            onClick={close}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={save.pending}>
                            {save.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            Set temporary password
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
