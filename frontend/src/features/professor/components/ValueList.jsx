// Names with their values, for what a professor can read but not change
// (spec/roles/professor.md §15, T-JM-120): the grades' dates, and a finalized
// class's settings.

// items: [[name, value]].
export function ValueList({ items }) {
    return (
        <dl className="m-0 grid w-full gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map(([name, value]) => (
                <div
                    key={name}
                    className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-border bg-muted px-4 py-3"
                >
                    <dt className="type-small text-muted-foreground">{name}</dt>
                    <dd className="m-0 type-body font-semibold wrap-anywhere text-foreground">
                        {value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}
