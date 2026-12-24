// Shown while a page's chunk downloads, usually for a moment.
export function PageLoading() {
    return (
        <p
            role="status"
            className="m-0 flex min-h-dvh items-center justify-center type-small text-muted-foreground"
        >
            Loading…
        </p>
    );
}
