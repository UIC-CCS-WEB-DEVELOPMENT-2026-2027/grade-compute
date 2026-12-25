// "2 students deleted their accounts", with the dates and no names
// (spec/roles/professor.md §3, T-JM-161). With none, nothing shows.
import { formatDate } from "@/lib/format";

// dates: when, newest first, as the API gives them.
export function DeletedAccountsNote({ dates }) {
    if (dates.length === 0) return null;
    const who =
        dates.length === 1
            ? "1 student deleted their account"
            : `${dates.length} students deleted their accounts`;
    return (
        <p className="m-0 rounded-lg border border-border bg-muted px-4 py-3 type-small text-foreground">
            {who}: {[...new Set(dates.map(formatDate))].join("; ")}.
        </p>
    );
}
