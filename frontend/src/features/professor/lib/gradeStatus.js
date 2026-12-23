// A class's final grades (spec/roles/professor.md §15, T-JM-120): the names of
// its three statuses and what the professor's screens say about them.

export const STATUS_LABELS = {
    entering: "Entering scores",
    under_review: "Under review",
    finalized: "Finalized",
};

// Why a finalized class can't be changed, in the API's words.
export const CLOSED_MESSAGE =
    "The grades of this class are finalized. Reopen them to make changes.";

export const isFinalized = (schoolClass) => schoolClass.gradeStatus === "finalized";

// "4 students have no score", for a task's missing official scores.
export function missingText(count) {
    return count === 1 ? "1 student has no score" : `${count} students have no score`;
}
