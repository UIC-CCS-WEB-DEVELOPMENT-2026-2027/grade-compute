// The class record's Save with how many changes it saves
// (spec/roles/professor.md §11): in the bar, or in the sheet's corner while
// the bar is hidden (T-JM-201).
import { SaveIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { plural } from "@/features/professor/lib/record";
import { cn } from "@/lib/utils";

// changeCount: unsaved changes. saving: the save is running. inBar: with its
// icon, and on a phone only the icon and the number.
export function RecordSaveButton({ changeCount, saving, onSave, inBar = false, className }) {
    const words = saving ? "Saving…" : `Save ${plural(changeCount, "change")}`;
    return (
        <Button
            type="button"
            size="sm"
            data-save
            onClick={onSave}
            disabled={changeCount === 0 || saving}
            aria-label={words}
            className={cn("shrink-0 shadow-none tap:min-w-11", className)}
        >
            {inBar &&
                (saving ? (
                    <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                    <SaveIcon data-icon="inline-start" aria-hidden="true" />
                ))}
            <span className={cn(inBar && "max-sm:hidden")}>{saving ? "Saving…" : "Save"}</span>
            {!saving && changeCount > 0 && <span>{changeCount}</span>}
        </Button>
    );
}
