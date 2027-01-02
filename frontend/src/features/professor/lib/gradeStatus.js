// A class's final grades (spec/roles/professor.md §15, T-JM-120, T-JM-211): the
// names of the three statuses, and what the professor's screens say about a
// class and each of its terms.
import { formatDay, formatWhen } from "@/lib/format";
import { getTermGrade } from "@/lib/gradeStatus";
import { getClassTerms } from "@/lib/terms";

export const STATUS_LABELS = {
    entering: "Entering scores",
    under_review: "Under review",
    finalized: "Finalized",
};

// Each status's Badge variant.
export const STATUS_BADGES = {
    entering: "secondary",
    under_review: "outline",
    finalized: "default",
};

// The dates of a class's or a term's grades, as ValueList takes them.
export function getStatusDates({ status, releasedAt, reviewUntil, finalizedAt }) {
    return [
        releasedAt && ["Released", formatWhen(releasedAt)],
        status === "under_review" && [
            "Review until",
            reviewUntil ? formatDay(reviewUntil) : "No date",
        ],
        finalizedAt && ["Finalized on", formatWhen(finalizedAt)],
    ].filter(Boolean);
}

// Why a finalized class can't be changed, in the API's words.
export const CLOSED_MESSAGE =
    "The grades of this class are finalized. Reopen them to make changes.";

export const isFinalized = (schoolClass) => schoolClass.gradeStatus === "finalized";

export const isTermFinalized = (schoolClass, termKey) =>
    getTermGrade({ class: schoolClass }, termKey).gradeStatus === "finalized";

// The finalized ones among the terms the class shows, as { key, label }.
export function getFinalizedTerms(schoolClass) {
    return getClassTerms(schoolClass.gradingPeriods).filter(({ key }) =>
        isTermFinalized(schoolClass, key),
    );
}

// The keys of the terms under review.
export const getReviewTerms = (schoolClass) =>
    getClassTerms(schoolClass.gradingPeriods)
        .map(({ key }) => key)
        .filter((key) => getTermGrade({ class: schoolClass }, key).gradeStatus === "under_review");

// "Prelim is finalized" or "Prelim and Midterm are finalized", as the API says it.
export function describeFinalizedTerms(terms) {
    const names = terms.map(({ label }) => label).join(" and ");
    return `${names} ${terms.length === 1 ? "is" : "are"} finalized`;
}

// What a finalized term's sheet says, in the API's words.
export const sayClosed = (terms) =>
    `${describeFinalizedTerms(terms)}. Reopen ${terms.length === 1 ? "it" : "them"} to make changes.`;

// What a save says when it holds changes to finalized terms, which it refuses.
export function sayNothingSaved(terms) {
    const [its, it] = terms.length === 1 ? ["its", "it"] : ["their", "them"];
    return `${describeFinalizedTerms(terms)}, so nothing was saved. Discard ${its} changes or reopen ${it}, then save again.`;
}

// Why a setting can't change while these terms are finalized, in the API's words,
// or null with none. what: "this class can't be deleted".
export function sayCantChange(terms, what) {
    if (terms.length === 0) return null;
    return `${describeFinalizedTerms(terms)}, so ${what}. Reopen ${terms.length === 1 ? "it" : "them"} first.`;
}

// "4 students have no score", for a task's missing official scores.
export function missingText(count) {
    return count === 1 ? "1 student has no score" : `${count} students have no score`;
}
