// A class's final grades (spec/roles/professor.md §15, T-JM-120): the names of
// its three statuses and how the professor's screens write its dates.

export const STATUS_LABELS = {
    entering: "Entering scores",
    under_review: "Under review",
    finalized: "Finalized",
};

// Why a finalized class can't be changed, in the API's words.
export const CLOSED_MESSAGE =
    "The grades of this class are finalized. Reopen them to make changes.";

export const isFinalized = (schoolClass) => schoolClass.gradeStatus === "finalized";

// "Nov 10, 2026, 10:00 AM", in Manila, from the API's time.
export function formatWhen(iso) {
    return new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(iso));
}

// "Nov 20, 2026", from a day without a time ("2026-11-20").
export function formatDay(day) {
    return new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", dateStyle: "medium" }).format(
        new Date(`${day}T00:00:00Z`),
    );
}

// "4 students have no score", for a task's missing official scores.
export function missingText(count) {
    return count === 1 ? "1 student has no score" : `${count} students have no score`;
}
