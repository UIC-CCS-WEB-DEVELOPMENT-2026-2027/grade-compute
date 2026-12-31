// One choice of a row of them, as a button with its radio inside: the sign-in page's
// role and view (F1, F29), and the age question about consent (F31). Render it inside
// a RadioGroup; children: the RadioGroupItem and its words.
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function RadioChoice({ className, children }) {
    return (
        <Label
            className={cn(
                "min-h-9 flex-1 cursor-pointer justify-center gap-2 rounded-lg border border-input px-2 py-1 font-normal text-muted-foreground transition-colors hover:border-primary has-data-checked:border-primary has-data-checked:bg-secondary has-data-checked:font-semibold has-data-checked:text-primary tap:min-h-11",
                className,
            )}
        >
            {children}
        </Label>
    );
}
