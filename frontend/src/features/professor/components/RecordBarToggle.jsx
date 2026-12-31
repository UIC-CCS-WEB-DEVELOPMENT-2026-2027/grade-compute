// The one button that hides and shows the class record's bar
// (spec/roles/professor.md §11, T-JM-201): ⌃ at the bar's far left, and ⌄ at
// the same spot in the sheet's corner once the bar is hidden.
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { RecordToolButton } from "@/features/professor/components/RecordToolButton";

// isHidden: the bar is. onToggle({ byKey }): byKey, pressed with a key, so the
// focus should stay on the button.
export function RecordBarToggle({ isHidden, onToggle, className }) {
    return (
        <RecordToolButton
            label={isHidden ? "Show the toolbar" : "Hide the toolbar"}
            icon={isHidden ? ChevronDownIcon : ChevronUpIcon}
            keys="Ctrl+Shift+F"
            aria-keyshortcuts="Control+Shift+F"
            variant={isHidden ? "outline" : "ghost"}
            onClick={(event) => onToggle({ byKey: event.detail === 0 })}
            className={className}
            data-bar-toggle
        />
    );
}
