// The one message helper (spec/api.md §4, §6): turns a failed API call into
// what the user sees, so every screen words the same error the same way.
import axios from "axios";

// The API's words for a request from a tab that shows another account than the
// one signed in (spec/api.md §6, T-JM-166).
export const ACCOUNT_CHANGED = "Another account is signed in on this browser. Nothing was saved.";

// The API's words for an account nobody agreed to the Privacy Notice for (F31,
// T-JM-128): it opens only the screen that asks.
export const CONSENT_NEEDED = "Agree to the Privacy Notice to continue.";

const MESSAGES = {
    offline: "You're offline. Check your connection and try again.",
    unreachable: "CompUGrade can't be reached. Check your connection and try again.",
    sessionEnded: "Your session has ended. Sign in again to continue.",
    forbidden: "You don't have access to this.",
    notFound: "This doesn't exist any more.",
    conflict: "This was changed since you opened it.",
    tooLarge: "This is too large to send. Send less at once.",
    invalid: "Check the highlighted fields.",
    tooMany: "Too many attempts.",
    serverError: "Something went wrong on our side. Try again.",
};

// Laravel's words for a policy that says no. The API's own 403 messages
// (a deactivated account, a password to change) are shown as they are.
const LARAVEL_FORBIDDEN = "This action is unauthorized.";
const LARAVEL_UNAVAILABLE = "Service Unavailable";

function firstMessages(errors) {
    return Object.fromEntries(
        Object.entries(errors ?? {}).map(([field, messages]) => [
            field,
            Array.isArray(messages) ? messages[0] : String(messages),
        ]),
    );
}

// How long a 429 asks the user to wait: its Retry-After header, in seconds.
// Without one (a limit of the host's, not the API's), "a minute".
function waitText(headers) {
    const header = headers?.["retry-after"];
    const seconds = Math.max(1, Math.ceil(Number(header)));
    if (!header || !Number.isFinite(seconds)) return "a minute";
    if (seconds < 60) return seconds === 1 ? "1 second" : `${seconds} seconds`;
    const minutes = Math.ceil(seconds / 60);
    return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}

function messageFor(status, body, headers) {
    if (status === 401 || status === 419) return MESSAGES.sessionEnded;
    if (status === 403) {
        return body?.message && body.message !== LARAVEL_FORBIDDEN
            ? body.message
            : MESSAGES.forbidden;
    }
    if (status === 404) return MESSAGES.notFound;
    if (status === 409) {
        return body?.message === ACCOUNT_CHANGED ? ACCOUNT_CHANGED : MESSAGES.conflict;
    }
    if (status === 413) return MESSAGES.tooLarge;
    // An email that couldn't be sent (spec/api.md §4); Laravel's own 503 has no words
    // for the user.
    if (status === 503 && body?.message && body.message !== LARAVEL_UNAVAILABLE) {
        return body.message;
    }
    if (status === 429) return `${MESSAGES.tooMany} Try again in ${waitText(headers)}.`;
    return MESSAGES.serverError;
}

// Returns null for a cancelled request (the screen moved on, so nothing is
// shown). Otherwise:
//   status       the HTTP status, or null when no answer came
//   message      one sentence for the screen
//   fieldErrors  { field: message } for a 422 (empty otherwise)
//   current      the newer record a 409 sends, or null
//   apiMessage   the API's own message, for a form whose 404 or 409 can mean
//                more than one thing (T-JM-66), or null
//   canRetry     whether "Try again" makes sense
//   terms        only for a 403 that names the finalized terms it was refused
//                for (T-JM-211)
export function describeApiError(error) {
    if (!error || axios.isCancel(error)) return null;

    const response = error.response;
    if (!response) {
        const offline = typeof navigator !== "undefined" && navigator.onLine === false;
        return {
            status: null,
            message: offline ? MESSAGES.offline : MESSAGES.unreachable,
            fieldErrors: {},
            current: null,
            apiMessage: null,
            canRetry: true,
        };
    }

    const { status, data, headers } = response;
    if (status === 422) {
        const fieldErrors = firstMessages(data?.errors);
        return {
            status,
            message: Object.values(fieldErrors)[0] ?? data?.message ?? MESSAGES.invalid,
            fieldErrors,
            current: null,
            apiMessage: data?.message ?? null,
            canRetry: false,
        };
    }

    return {
        status,
        message: messageFor(status, data, headers),
        fieldErrors: {},
        current: status === 409 ? (data?.current ?? null) : null,
        apiMessage: status < 500 ? (data?.message ?? null) : null,
        canRetry: status >= 500 || status === 429,
        ...(status === 403 && data?.terms ? { terms: data.terms } : {}),
    };
}
