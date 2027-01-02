// Says that a saved rule already does what a file does (spec/roles/professor.md §12).
export function SameRuleNote({ ruleName }) {
    return (
        <p className="m-0 rounded-lg border border-primary/20 bg-secondary px-4 py-3 type-small text-foreground">
            {ruleName} already gives the same grades as this file.
        </p>
    );
}
