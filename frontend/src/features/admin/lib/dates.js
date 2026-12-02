// Dates on the administrator's screens, in Manila time (spec/api.md §1).

// "Nov 11, 2026" for an ISO time, or "—".
export function formatDay(iso) {
    if (!iso) return "—";
    return new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "medium",
    }).format(new Date(iso));
}

// "Nov 11, 2026, 9:30 AM" for an ISO time, or "—".
export function formatMoment(iso) {
    if (!iso) return "—";
    return new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(iso));
}
