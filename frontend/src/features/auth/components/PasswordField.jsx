// A password field of the sign-in and reset pages (F1), with a button that shows it.
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { Field, FieldLabel } from "@/components/ui/field";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from "@/components/ui/input-group";
import { FieldErrorLine } from "./AuthTextField";

// isNew: a password being chosen, so the browser offers to make one.
export function PasswordField({ id, label, value, onChange, visible, onToggle, error, isNew }) {
    const toggleLabel =
        (visible ? "Hide " : "Show ") +
        (id === "confirmPassword" ? "confirmed password" : "password");
    return (
        <Field data-invalid={Boolean(error)} className="gap-1.5">
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <InputGroup>
                <InputGroupInput
                    id={id}
                    name={id}
                    required
                    type={visible ? "text" : "password"}
                    value={value}
                    onChange={onChange}
                    autoComplete={isNew ? "new-password" : "current-password"}
                    placeholder={
                        id === "confirmPassword" ? "Confirm your password" : "Enter your password"
                    }
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${id}-error` : undefined}
                />
                <InputGroupAddon align="inline-end">
                    <InputGroupButton
                        size="icon-xs"
                        className="relative tap:after:absolute tap:after:-inset-2.75"
                        aria-label={toggleLabel}
                        title={toggleLabel}
                        aria-controls={id}
                        aria-pressed={visible}
                        onClick={onToggle}
                    >
                        {visible ? (
                            <EyeOffIcon aria-hidden="true" />
                        ) : (
                            <EyeIcon aria-hidden="true" />
                        )}
                    </InputGroupButton>
                </InputGroupAddon>
            </InputGroup>
            <FieldErrorLine id={id} error={error} />
        </Field>
    );
}
