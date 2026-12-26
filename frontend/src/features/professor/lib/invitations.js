// The emails a professor pastes to invite students (spec/roles/professor.md §3,
// T-JM-161). Pure functions.

// The most emails in one request (spec/api.md §5.6).
export const MAX_EMAILS = 100;

// The emails in a pasted text, in lowercase, each once, in order. They are
// separated by lines, commas, semicolons or spaces. In "Ana Cruz
// <ana@school.edu>" only the address counts. A word that isn't an email stays in
// the list: the API says so of it, and the professor corrects it.
export function parseEmails(text) {
    const withoutNames = text.replace(/([^<>;\n]*)<([^<>]*)>/g, (_, before, address) => {
        const emailsBefore = before.split(/[\s,]+/).filter((word) => word.includes("@"));
        return ` ${emailsBefore.join(" ")} ${address} `;
    });
    const emails = withoutNames
        .split(/[\s,;]+/)
        .map((word) => word.replace(/^["'(]+|["')]+$/g, "").toLowerCase())
        .filter(Boolean);
    return [...new Set(emails)];
}

// "1 email", "38 emails".
export function countEmails(count) {
    return `${count} ${count === 1 ? "email" : "emails"}`;
}

// "1 invitation", "38 invitations".
export function countInvitations(count) {
    return `${count} ${count === 1 ? "invitation" : "invitations"}`;
}

// Why the API skipped an email (its `reason`).
export const SKIPPED_REASONS = {
    in_class: "Already in this class",
    invited: "Already invited",
    invalid: "Not a valid email address",
};
