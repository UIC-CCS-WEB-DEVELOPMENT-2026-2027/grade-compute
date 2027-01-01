// The email of a student's parent or guardian, who is asked to agree for them (F31,
// T-JM-128).
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

// hint: the line under it while nothing is wrong. onChange(email).
export function ParentEmailField({ value, onChange, error, hint, ...inputProps }) {
    return (
        <Field data-invalid={Boolean(error)} className="gap-1.5">
            <FieldLabel htmlFor="parentEmail">
                Your parent&apos;s or guardian&apos;s email
            </FieldLabel>
            <Input
                id="parentEmail"
                name="parentEmail"
                type="email"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "parentEmail-error" : "parentEmail-hint"}
                {...inputProps}
            />
            {error ? (
                <FieldError id="parentEmail-error">{error}</FieldError>
            ) : (
                <FieldDescription id="parentEmail-hint">{hint}</FieldDescription>
            )}
        </Field>
    );
}
