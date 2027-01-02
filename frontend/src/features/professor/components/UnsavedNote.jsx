// Said before a class's grades move on while its class record has unsaved
// changes (spec/roles/professor.md §15, T-JM-120): they aren't part of the
// move, and once finalized they can't be saved.

// count: the class record's unsaved changes, in the term that moves when
// termName names one (T-JM-211), else all of them.
export function UnsavedNote({ count, termName }) {
    if (!count) return null;
    return (
        <p className="m-0 type-small font-semibold text-foreground">
            The class record has {count} unsaved {count === 1 ? "change" : "changes"}
            {termName && ` in ${termName}`}. Save {count === 1 ? "it" : "them"} first if{" "}
            {count === 1 ? "it" : "they"} should count.
        </p>
    );
}
