// What a new password needs (F1), ticked off as it is typed.
import { cn } from "@/lib/utils";
import { PASSWORD_REQUIREMENTS } from "@/features/auth/lib/accounts";

// showMissing: mark what is still missing, once the form was sent.
export function PasswordRequirements({ password, showMissing }) {
    return (
        <ul
            className="m-0 grid grid-cols-2 gap-x-2.5 gap-y-0.5 p-0 type-small"
            aria-label="Password requirements"
        >
            {PASSWORD_REQUIREMENTS.map((requirement) => (
                <li
                    key={requirement.label}
                    className={cn(
                        "transition-colors",
                        requirement.test(password)
                            ? "text-success"
                            : showMissing
                              ? "text-destructive"
                              : "text-muted-foreground",
                    )}
                >
                    <span aria-hidden="true">
                        {requirement.test(password) ? "✓" : showMissing ? "×" : "·"}
                    </span>{" "}
                    {requirement.label}
                </li>
            ))}
        </ul>
    );
}
