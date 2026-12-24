// The "Delete" button that opens DeleteRuleDialog, on a rule card and in the
// rule editor: soft coral, so it reads apart from the other buttons.
import { Button } from "@/components/ui/button";

// Other props (size, onClick) go to the Button.
export function DeleteRuleButton(props) {
    return (
        <Button variant="destructive" {...props}>
            Delete
        </Button>
    );
}
