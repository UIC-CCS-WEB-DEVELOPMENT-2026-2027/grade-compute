// What an account sees after an administrator set a temporary password for it
// (spec/roles/admin.md §4, spec/api.md §2, T-JM-62): only a form to choose a
// new password, and Log Out, on every address, with no sidebar. Once saved
// (PUT /api/user/password), the account opens as usual.
import { useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { getPasswordError } from "@/features/auth/lib/accounts";
import { loadSession, signOut } from "@/services/auth";
import { changePassword } from "@/services/profile";

// The form's fields: their labels, and the API's names for their errors.
const FIELDS = [
    { name: "currentPassword", label: "Temporary password", autoComplete: "current-password" },
    { name: "password", label: "New password", autoComplete: "new-password" },
    { name: "passwordConfirmation", label: "Confirm new password", autoComplete: "new-password" },
];

function validate(values) {
    const errors = {};
    if (!values.currentPassword) errors.currentPassword = "Enter your temporary password.";
    const passwordError = getPasswordError(values.password);
    if (passwordError) errors.password = passwordError;
    if (!values.passwordConfirmation) errors.passwordConfirmation = "Please confirm your password.";
    else if (values.passwordConfirmation !== values.password) {
        errors.passwordConfirmation = "Passwords do not match.";
    }
    return errors;
}

export function ChooseNewPassword() {
    const id = useId();
    const navigate = useNavigate();
    const [values, setValues] = useState({
        currentPassword: "",
        password: "",
        passwordConfirmation: "",
    });
    const [errors, setErrors] = useState({});
    const save = useApiAction(changePassword);

    async function handleSubmit(event) {
        event.preventDefault();
        if (save.pending) return;
        const found = validate(values);
        setErrors(found);
        if (Object.keys(found).length) {
            event.currentTarget.elements.namedItem(Object.keys(found)[0])?.focus();
            return;
        }
        const result = await save.run(values);
        if (result.ok) {
            // The account no longer has to change its password: open it.
            await loadSession({ force: true });
        } else if (result.error) {
            setErrors(result.error.fieldErrors ?? {});
        }
    }

    const formError =
        save.error && Object.keys(save.error.fieldErrors ?? {}).length === 0
            ? save.error.message
            : "";

    return (
        <main className="flex min-h-dvh items-start justify-center bg-background p-6 md:items-center">
            <Card className="w-full max-w-md">
                <CardContent className="flex flex-col gap-6">
                    <header className="flex flex-col gap-2">
                        <h1 className="m-0 type-page-title text-foreground">
                            Choose a new password
                        </h1>
                        <p className="m-0 type-body text-muted-foreground">
                            An administrator set a temporary password for your account. Choose a new
                            one to continue.
                        </p>
                    </header>
                    <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
                        <FieldGroup>
                            {FIELDS.map((field) => (
                                <Field key={field.name} data-invalid={Boolean(errors[field.name])}>
                                    <FieldLabel htmlFor={`${id}-${field.name}`}>
                                        {field.label}
                                    </FieldLabel>
                                    <Input
                                        id={`${id}-${field.name}`}
                                        name={field.name}
                                        type="password"
                                        autoComplete={field.autoComplete}
                                        value={values[field.name]}
                                        aria-invalid={Boolean(errors[field.name])}
                                        aria-describedby={
                                            errors[field.name]
                                                ? `${id}-${field.name}-error`
                                                : undefined
                                        }
                                        onChange={(event) => {
                                            const { value } = event.target;
                                            setValues((previous) => ({
                                                ...previous,
                                                [field.name]: value,
                                            }));
                                            setErrors((previous) => ({
                                                ...previous,
                                                [field.name]: undefined,
                                            }));
                                        }}
                                    />
                                    {field.name === "password" && !errors.password && (
                                        <FieldDescription>
                                            At least 8 characters, with an uppercase letter, a
                                            number and a special character.
                                        </FieldDescription>
                                    )}
                                    {errors[field.name] && (
                                        <FieldError id={`${id}-${field.name}-error`}>
                                            {errors[field.name]}
                                        </FieldError>
                                    )}
                                </Field>
                            ))}
                        </FieldGroup>
                        <ServerStartingNotice show={save.isSlow} className="m-0" />
                        {formError && (
                            <Alert variant="destructive" aria-live="assertive">
                                <AlertDescription className="text-destructive">
                                    {formError}
                                </AlertDescription>
                            </Alert>
                        )}
                        <div className="flex flex-wrap gap-3">
                            <Button type="submit" disabled={save.pending}>
                                {save.pending && (
                                    <Spinner data-icon="inline-start" aria-hidden="true" />
                                )}
                                {save.pending ? "Saving…" : "Save new password"}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => signOut().then(() => navigate("/"))}
                            >
                                Log Out
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </main>
    );
}
