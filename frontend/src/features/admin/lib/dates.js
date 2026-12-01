// Dates on the administrator's screens, in Manila time (spec/api.md §1).

// "Nov 11, 2026" for an ISO time, or "—".
export function formatDay(iso) {
    if (!iso) return "—";
    return new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "medium",
    }).format(new Date(iso));
}
