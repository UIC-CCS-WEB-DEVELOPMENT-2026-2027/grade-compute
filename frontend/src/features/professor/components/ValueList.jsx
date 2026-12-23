// Names with their values, for what a professor can read but not change
// (spec/roles/professor.md §15, T-JM-120): the grades' dates, and a finalized
// class's settings.

// items: [[name, value]].
export function ValueList({ items }) {
    return (
        <dl className="m-0 grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map(([name, value]) => (
                <div key={name} className="flex min-w-0 flex-col gap-0.5">
                    <dt className="type-small text-muted-foreground">{name}</dt>
                    <dd className="m-0 type-body wrap-anywhere text-foreground">{value}</dd>
                </div>
            ))}
        </dl>
    );
}
