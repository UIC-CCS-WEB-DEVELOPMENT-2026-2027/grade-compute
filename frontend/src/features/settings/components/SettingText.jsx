// The left side of a Settings row: the setting's name and a line about it.
// The control (a button or a switch) sits beside it.
import { cn } from "@/lib/utils";

// descriptionClassName: for a row on a tinted panel, where the muted colour
// is too light (Account Actions' Log out, AX13).
export function SettingText({ title, description, descriptionClassName }) {
    return (
        <div className="min-w-0">
            <h3 className="m-0 mb-1 type-small font-semibold text-foreground">{title}</h3>
            <p className={cn("m-0 type-small text-muted-foreground", descriptionClassName)}>
                {description}
            </p>
        </div>
    );
}
