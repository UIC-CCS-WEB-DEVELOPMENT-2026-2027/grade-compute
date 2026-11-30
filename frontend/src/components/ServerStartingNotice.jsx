// What a screen shows when the API has not answered after 5 seconds: the
// free host may be waking up (spec/api.md §6). Shown in the screen's status
// area, so screen readers announce it once.
export function ServerStartingNotice({ show, className }) {
    return (
        <p role="status" className={className}>
            {show && (
                <span className="type-small text-muted-foreground">
                    Starting the server… This can take up to a minute.
                </span>
            )}
        </p>
    );
}
