// The student's guardian details in Settings, "Parents and guardians"
// (spec/roles/parent.md §2): each parent's or guardian's name, relationship
// and email, which a parent's guardian-details request (variant B) must
// match. The student adds, changes and removes them.
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { ConfirmRemoveDialog } from "@/features/settings/components/ConfirmRemoveDialog";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { addGuardian, fetchGuardians, removeGuardian, updateGuardian } from "@/services/profile";

const FIELDS = [
    { name: "name", label: "Full name", autoComplete: "off", placeholder: "e.g. Rosa Ang" },
    {
        name: "relationship",
        label: "Relationship",
        autoComplete: "off",
        placeholder: "e.g. Mother, Guardian",
    },
    { name: "email", label: "Email", type: "email", autoComplete: "off" },
];

// The API's own messages (StoreGuardianRequest), so the browser's checks
// read the same.
const REQUIRED = {
    name: "Full name is required.",
    relationship: "Relationship is required.",
    email: "Email is required.",
};
const INVALID_EMAIL = "Enter a valid email address.";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function checkGuardian(values) {
    const errors = {};
    for (const field of Object.keys(REQUIRED)) {
        if (!values[field]) errors[field] = REQUIRED[field];
    }
    if (values.email && !EMAIL_PATTERN.test(values.email)) errors.email = INVALID_EMAIL;
    return errors;
}

// guardian: the details being changed, or null for new ones.
// onDone(): called after saving, or on Cancel.
function GuardianForm({ guardian, onDone }) {
    const [values, setValues] = useState({
        name: guardian?.name ?? "",
        relationship: guardian?.relationship ?? "",
        email: guardian?.email ?? "",
    });
    const [fieldErrors, setFieldErrors] = useState({});
    const save = useApiAction((changes) =>
        guardian ? updateGuardian(guardian.id, changes) : addGuardian(changes),
    );
    const idPrefix = `guardian-${guardian?.id ?? "new"}`;

    async function handleSubmit(event) {
        event.preventDefault();
        if (save.pending) return;
        const form = event.currentTarget;
        const trimmed = Object.fromEntries(
            Object.entries(values).map(([field, value]) => [field, value.trim()]),
        );
        const errors = checkGuardian(trimmed);
        setFieldErrors(errors);
        if (Object.keys(errors).length > 0) {
            form.elements.namedItem(Object.keys(errors)[0])?.focus();
            return;
        }
        const result = await save.run(trimmed);
        if (result.ok) {
            onDone();
            return;
        }
        if (result.error && Object.keys(result.error.fieldErrors).length > 0) {
            setFieldErrors(result.error.fieldErrors);
            form.elements.namedItem(Object.keys(result.error.fieldErrors)[0])?.focus();
        }
    }

    function change(field, value) {
        setValues((current) => ({ ...current, [field]: value }));
        setFieldErrors((current) => ({ ...current, [field]: "" }));
        save.clearError();
    }

    const formError =
        save.error && Object.keys(save.error.fieldErrors).length === 0 ? save.error.message : "";

    return (
        <form
            className="flex flex-col gap-4 rounded-xl border border-border bg-muted p-4"
            onSubmit={handleSubmit}
            noValidate
            aria-label={guardian ? `Change ${guardian.name}'s details` : "Add a guardian"}
        >
            <FieldGroup className="grid gap-4 lg:grid-cols-3">
                {FIELDS.map(({ name, label, type = "text", autoComplete, placeholder }) => {
                    const id = `${idPrefix}-${name}`;
                    const error = fieldErrors[name];
                    return (
                        <Field key={name} data-invalid={Boolean(error)} className="gap-2">
                            <FieldLabel htmlFor={id} className="text-foreground">
                                {label}
                            </FieldLabel>
                            <Input
                                id={id}
                                name={name}
                                type={type}
                                autoComplete={autoComplete}
                                placeholder={placeholder}
                                value={values[name]}
                                aria-invalid={Boolean(error)}
                                aria-describedby={error ? `${id}-error` : undefined}
                                onChange={(event) => change(name, event.target.value)}
                                className="bg-card"
                            />
                            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
                        </Field>
                    );
                })}
            </FieldGroup>
            <ServerStartingNotice show={save.isSlow} className="m-0" />
            {formError && (
                <Alert variant="destructive" aria-live="assertive">
                    <AlertDescription className="text-destructive">{formError}</AlertDescription>
                </Alert>
            )}
            <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={save.pending}>
                    {save.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {save.pending ? "Saving…" : guardian ? "Save changes" : "Add guardian"}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    className="bg-card"
                    onClick={onDone}
                    disabled={save.pending}
                >
                    Cancel
                </Button>
            </div>
        </form>
    );
}

export function GuardianDetails() {
    const read = useApiData(["guardians"], (signal) => fetchGuardians({ signal }));
    const guardians = read.data;
    // null, "new", or the id of the details being changed.
    const [editing, setEditing] = useState(null);
    const [toRemove, setToRemove] = useState(null);
    const removal = useApiAction(removeGuardian);

    async function confirmRemove() {
        const result = await removal.run(toRemove.id);
        if (result.ok) setToRemove(null);
    }

    let body;
    if (read.error && !guardians) {
        body = <LoadError what="Your guardian details" error={read.error} onRetry={read.reload} />;
    } else if (!guardians) {
        body = (
            <div aria-busy="true" className="flex flex-col gap-3">
                <span role="status" className="sr-only">
                    Loading your guardian details…
                </span>
                <ServerStartingNotice show={read.isSlow} className="m-0" />
                <Skeleton className="h-16 w-full rounded-lg" />
            </div>
        );
    } else {
        body = (
            <div className="flex flex-col gap-3">
                {guardians.length === 0 && editing !== "new" && (
                    <EmptyState
                        title="No guardian details yet"
                        description="Add a parent's or guardian's details so they can ask to see your official grades."
                        actions={<Button onClick={() => setEditing("new")}>Add a guardian</Button>}
                    />
                )}
                {guardians.length > 0 && (
                    <ul className="m-0 flex list-none flex-col gap-3 p-0">
                        {guardians.map((guardian) =>
                            editing === guardian.id ? (
                                <li key={guardian.id}>
                                    <GuardianForm
                                        guardian={guardian}
                                        onDone={() => setEditing(null)}
                                    />
                                </li>
                            ) : (
                                <li
                                    key={guardian.id}
                                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4"
                                >
                                    <div className="flex min-w-0 flex-col">
                                        <span className="type-body font-semibold text-foreground">
                                            {guardian.name}
                                        </span>
                                        <span className="type-small break-all text-muted-foreground">
                                            {guardian.relationship} · {guardian.email}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            variant="outline"
                                            className="bg-card"
                                            onClick={() => setEditing(guardian.id)}
                                            aria-label={`Change ${guardian.name}'s details`}
                                        >
                                            Change
                                        </Button>
                                        <Button
                                            variant="outline"
                                            className="bg-card text-destructive"
                                            onClick={() => setToRemove(guardian)}
                                            aria-label={`Remove ${guardian.name}'s details`}
                                        >
                                            Remove
                                        </Button>
                                    </div>
                                </li>
                            ),
                        )}
                    </ul>
                )}
                {editing === "new" ? (
                    <GuardianForm guardian={null} onDone={() => setEditing(null)} />
                ) : (
                    guardians.length > 0 && (
                        <div>
                            <Button
                                variant="outline"
                                className="bg-card"
                                onClick={() => setEditing("new")}
                            >
                                + Add a guardian
                            </Button>
                        </div>
                    )
                )}
            </div>
        );
    }

    return (
        <section aria-labelledby="guardian-details-title" className="flex flex-col gap-3">
            <div>
                <h4
                    id="guardian-details-title"
                    className="m-0 type-body font-semibold text-foreground"
                >
                    Guardian details
                </h4>
                <p className="m-0 mt-1 type-small text-muted-foreground">
                    A parent who asks with their name and email must match these exactly.
                </p>
            </div>
            {body}
            <ConfirmRemoveDialog
                open={toRemove !== null}
                title="Remove these guardian details?"
                description={
                    toRemove
                        ? `Remove ${toRemove.name}'s details? A parent can't use them to ask to link to you any more. Links already made stay.`
                        : ""
                }
                action={removal}
                onConfirm={confirmRemove}
                onClose={() => setToRemove(null)}
            />
        </section>
    );
}
