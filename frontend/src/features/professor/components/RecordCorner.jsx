// What stands in the sheet's top-left corner, beside "Student", while the bar
// is hidden (spec/roles/professor.md §11, T-JM-201): ⌄, which shows the bar
// again, where ⌃ was; and Save while something is unsaved. It lies over the
// sheet, whose heading there leaves it the room (CORNER_ROOM, recordStyles.js).
import { RecordBarToggle } from "@/features/professor/components/RecordBarToggle";
import { RecordSaveButton } from "@/features/professor/components/RecordSaveButton";
import { RecordShortcutsHelp } from "@/features/professor/components/RecordShortcutsHelp";
import { cn } from "@/lib/utils";

// cornerRef: for F6. isShort: the sheet has one row of groups, so the corner
// is one row high. canSave: with the save's changeCount, saving and onSave.
// shortcuts: { open, onOpenChange }, for Ctrl+/.
export function RecordCorner({
    cornerRef,
    isShort,
    canSave,
    changeCount,
    saving,
    shortcuts,
    onSave,
    onToggle,
}) {
    // One row is 32px high; on touch screens 44px, as the buttons are.
    const height = isShort && "h-7 tap:h-control";
    return (
        <div
            ref={cornerRef}
            role="toolbar"
            aria-label="Class record"
            className={cn(
                "pointer-events-none absolute left-1 z-10 flex w-(--record-names-inside) items-center justify-between *:pointer-events-auto",
                isShort ? "top-0.5 tap:top-0" : "top-1 tap:top-0.5",
            )}
        >
            <RecordBarToggle isHidden onToggle={onToggle} className={cn(height)} />
            {canSave && (
                <RecordSaveButton
                    changeCount={changeCount}
                    saving={saving}
                    onSave={onSave}
                    className={cn(height)}
                />
            )}
            <RecordShortcutsHelp {...shortcuts} withButton={false} />
        </div>
    );
}
