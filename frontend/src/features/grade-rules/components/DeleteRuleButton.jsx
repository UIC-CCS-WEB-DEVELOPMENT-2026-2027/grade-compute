// The "Delete" button that opens DeleteRuleDialog, on a rule card and in the
// rule editor: soft coral, so it reads apart from the other buttons.
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// className: added before the destructive colours. Other props (size,
// onClick) go to the Button.
export function DeleteRuleButton({ className, ...props }) {
    return (
        <Button
            variant="outline"
            className={cn(
                className,
                "border-warning/35 bg-warning-soft text-destructive hover:border-destructive hover:bg-warning-soft hover:text-destructive",
            )}
            {...props}
        >
            Delete
        </Button>
    );
}
