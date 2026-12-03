// The class record's cell bar (spec/roles/professor.md §11, T-JM-96), like a
// spreadsheet's formula bar: it says where the chosen cell is ("Ana Cruz ·
// Quiz 2 · out of 20") and edits its value, and has Changes for a score with
// a history. With a block selected it says how many cells.
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// place: where the chosen cell is, or null with none. value: what the field
// shows (the draft while editing). editable: the cell can be typed into.
// type: "date" for a new session's date. selectedCount: cells in the block.
// changes: how many changes the score has. on…: what the professor did.
export function RecordCellBar({
    inputId,
    place,
    value,
    editable,
    type = "text",
    selectedCount,
    changes,
    onChange,
    onEnter,
    onEscape,
    onShowChanges,
}) {
    return (
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-card px-2 py-1">
            <label htmlFor={inputId} className="min-w-0 truncate text-muted-foreground sm:max-w-80">
                {place ?? "Choose a cell"}
                {selectedCount > 1 ? ` · ${selectedCount} cells selected` : ""}
            </label>
            <Input
                id={inputId}
                type={type}
                className="h-control-sm min-w-0 flex-1 basis-40"
                value={value}
                readOnly={!editable}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === "Enter") {
                        event.preventDefault();
                        onEnter(event.shiftKey);
                    } else if (event.key === "Escape") {
                        event.preventDefault();
                        event.stopPropagation();
                        onEscape();
                    }
                }}
            />
            {changes > 0 && (
                <Button type="button" variant="outline" size="sm" onClick={onShowChanges}>
                    Changes ({changes})
                </Button>
            )}
        </div>
    );
}
