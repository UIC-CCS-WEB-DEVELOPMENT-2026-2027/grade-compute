// The questions about consent to the Privacy Notice (F31, T-JM-128), the same when
// registering and for an account made before: what is missing, in the API's words,
// and what the API gets. Pure functions.
import { getEmailError } from "@/lib/email";

// age: "adult" (18 or older) or "minor" (under 18), students only. accepted: the
// box, which a student under 18 doesn't see.
export const NO_CONSENT = { age: "", parentEmail: "", accepted: false };

export const TICK_THE_BOX = "Read the Privacy Notice and tick this box to continue.";

const isUnder18 = (values, isStudent) => isStudent && values.age === "minor";

// By the API's field: { isMinor, parentEmail, privacyAccepted }, or {}.
export function getConsentErrors(values, { isStudent, ownEmail }) {
    if (isUnder18(values, isStudent)) {
        const parentEmail = getParentEmailError(values.parentEmail, ownEmail);
        return parentEmail ? { parentEmail } : {};
    }
    const errors = {};
    if (isStudent && !values.age) errors.isMinor = "Choose one.";
    if (!values.accepted) errors.privacyAccepted = TICK_THE_BOX;
    return errors;
}

function getParentEmailError(parentEmail, ownEmail) {
    const isOwn = parentEmail.trim().toLowerCase() === ownEmail.trim().toLowerCase();
    if (parentEmail.trim() && isOwn) {
        return "Use your parent's or guardian's own email, not yours.";
    }
    return getEmailError(parentEmail);
}

export function toConsentFields(values, isStudent) {
    if (isUnder18(values, isStudent)) {
        return { isMinor: true, parentEmail: values.parentEmail.trim() };
    }
    return { ...(isStudent && { isMinor: false }), privacyAccepted: values.accepted };
}
