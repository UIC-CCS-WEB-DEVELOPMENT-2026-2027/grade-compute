// A text field of the sign-in page (F1), with its error or a line about it.
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

// One line of space is kept under each field for its error, so the form
// doesn't move when an error appears. The error is announced (role="alert").
export function FieldErrorLine({ id, error }) {
    return (
        <div className="min-h-5">
            {error && (
                <FieldError id={`${id}-error`} className="type-small">
                    {error}
                </FieldError>
            )}
        </div>
    );
}

// hint: a line under the field, instead of the space kept for its error.
export function AuthTextField({ id, label, error, hint, ...inputProps }) {
    return (
        <Field data-invalid={Boolean(error)} className="gap-1.5">
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Input
                id={id}
                name={id}
                required
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
                {...inputProps}
            />
            {hint && !error ? (
                <p
                    id={`${id}-hint`}
                    className="m-0 mb-2.5 min-h-5 type-small text-muted-foreground"
                >
                    {hint}
                </p>
            ) : (
                <FieldErrorLine id={id} error={error} />
            )}
        </Field>
    );
}
