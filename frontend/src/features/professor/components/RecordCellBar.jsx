// The class record's cell bar (spec/roles/professor.md §11, T-JM-96), like a
// spreadsheet's formula bar: it says where the chosen cell is ("Ana Cruz ·
// Quiz 2 · out of 20") and edits its value, and has Changes for a score with
// a history. With a block selected it says how many cells.
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// place: where the chosen cell is, or null with none. value: what the field
// shows (the draft while editing). editable: the cell can be typed into.
// type: "date" for a new session's date. selectedCount: cells in the block.
// changes: how many changes the score has. inputRef: the field. marks: the
// chosen cell is a mark, so P, L, A and Clear show (on touch screens, with
// Done for the field; T-JM-96). on…: what the professor did.
export function RecordCellBar({
    inputId,
    place,
    value,
    editable,
    type = "text",
    selectedCount,
    stats = null,
    changes,
    onChange,
    onEnter,
    onEscape,
    onLeave,
    onShowChanges,
    inputRef = null,
    marks = false,
    onMark = () => {},
}) {
    return (
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-card px-2 py-1">
            <label htmlFor={inputId} className="min-w-0 truncate text-muted-foreground sm:max-w-80">
                {place ?? "Choose a cell"}
                {selectedCount > 1 ? ` · ${selectedCount} cells selected` : ""}
                {stats && (
                    // On phones the status bar has no room for them.
                    <span className="sm:hidden">
                        {" "}
                        · Sum {stats.sum} · Average {stats.average}
                    </span>
                )}
            </label>
            <Input
                ref={inputRef}
                id={inputId}
                type={type}
                className="h-control-sm min-w-0 flex-1 basis-40"
                value={value}
                readOnly={!editable}
                onChange={(event) => onChange(event.target.value)}
                onBlur={onLeave}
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
            {editable && (
                <Button
                    type="button"
                    size="sm"
                    className="hidden tap:inline-flex"
                    onClick={() => onEnter(false)}
                >
                    Done
                </Button>
            )}
            {marks && (
                <div role="group" aria-label="Mark" className="hidden gap-1 tap:flex">
                    {[
                        ["P", "Present"],
                        ["L", "Late"],
                        ["A", "Absent"],
                        ["", "Clear"],
                    ].map(([value, label]) => (
                        <Button
                            key={label}
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={label}
                            onClick={() => onMark(value)}
                        >
                            {value || "Clear"}
                        </Button>
                    ))}
                </div>
            )}
            {changes > 0 && (
                <Button type="button" variant="outline" size="sm" onClick={onShowChanges}>
                    Changes ({changes})
                </Button>
            )}
        </div>
    );
}
