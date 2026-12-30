// The text box over the cell being edited in the class record's sheet
// (spec/roles/professor.md §11): a date for a new session's date, else text.
// label: the cell's name for screen readers.
export function RecordCellEditor({ kind, label, text, onDraft, onBlur }) {
    return (
        <input
            autoFocus
            type={kind === "date" ? "date" : "text"}
            inputMode={kind === "score" || kind === "items" ? "numeric" : undefined}
            aria-label={label}
            className="absolute inset-0 h-full w-full bg-card px-2 type-small outline-2 -outline-offset-2 outline-primary"
            value={text}
            onChange={(event) => onDraft(event.target.value)}
            onBlur={onBlur}
        />
    );
}
