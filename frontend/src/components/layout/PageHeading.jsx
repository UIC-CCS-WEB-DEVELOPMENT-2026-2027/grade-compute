// A page's eyebrow and title (the h1), with an optional line under it, as the
// signed-in pages show them (T-JM-62). actions: optional buttons beside it.
export function PageHeading({ eyebrow, title, description, actions }) {
    return (
        <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-2">
                {eyebrow && (
                    <p className="m-0 type-caption tracking-widest text-muted-foreground">
                        {eyebrow}
                    </p>
                )}
                <h1 className="m-0 type-page-title text-foreground">{title}</h1>
                {description && (
                    <p className="m-0 type-body text-muted-foreground">{description}</p>
                )}
            </div>
            {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
        </header>
    );
}
