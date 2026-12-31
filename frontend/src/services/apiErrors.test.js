// The message helper (spec/api.md §4): one wording per kind of failure.
import axios from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { describeApiError } from "./apiErrors.js";

function failed(status, data = {}) {
    return new axios.AxiosError("Request failed", "ERR_BAD_REQUEST", {}, null, { status, data });
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("describeApiError", () => {
    it("shows nothing for a cancelled request or no error", () => {
        expect(describeApiError(new axios.CanceledError())).toBeNull();
        expect(describeApiError(null)).toBeNull();
    });

    it("says the API can't be reached when no answer came", () => {
        const error = new axios.AxiosError("Network Error", "ERR_NETWORK");
        expect(describeApiError(error)).toEqual({
            status: null,
            message: "CompUGrade can't be reached. Check your connection and try again.",
            fieldErrors: {},
            current: null,
            apiMessage: null,
            canRetry: true,
        });
    });

    it("keeps the API's own message for a 404 or 409, and never a 500's (T-JM-66)", () => {
        const failure = (status, message) =>
            new axios.AxiosError("Request failed", "ERR_BAD_REQUEST", undefined, undefined, {
                status,
                data: { message },
            });
        const conflict = describeApiError(failure(409, "This student is already in this class."));
        expect(conflict.message).toBe("This was changed since you opened it.");
        expect(conflict.apiMessage).toBe("This student is already in this class.");
        expect(describeApiError(failure(500, "SQLSTATE[42S02]")).apiMessage).toBeNull();
    });

    it("says the user is offline when the browser knows it", () => {
        vi.stubGlobal("navigator", { onLine: false });
        const error = new axios.AxiosError("Network Error", "ERR_NETWORK");
        expect(describeApiError(error).message).toBe(
            "You're offline. Check your connection and try again.",
        );
    });

    it("gives each field its first message for a 422", () => {
        const error = failed(422, {
            message: "The email or password is incorrect.",
            errors: {
                email: ["The email or password is incorrect."],
                "entries.3.officialScore": ["Too high.", "Not a number."],
            },
        });
        expect(describeApiError(error)).toMatchObject({
            status: 422,
            message: "The email or password is incorrect.",
            fieldErrors: {
                email: "The email or password is incorrect.",
                "entries.3.officialScore": "Too high.",
            },
            canRetry: false,
        });
    });

    it("keeps the newer record a 409 sends", () => {
        const error = failed(409, { message: "Changed.", current: { id: 3 } });
        expect(describeApiError(error)).toMatchObject({
            message: "This was changed since you opened it.",
            current: { id: 3 },
        });
    });

    it.each([
        [401, "Your session has ended. Sign in again to continue."],
        [419, "Your session has ended. Sign in again to continue."],
        [403, "You don't have access to this."],
        [404, "This doesn't exist any more."],
        [413, "This is too large to send. Send less at once."],
        [429, "Too many attempts. Try again in a minute."],
        [500, "Something went wrong on our side. Try again."],
        [503, "Something went wrong on our side. Try again."],
    ])("words a %i the same way everywhere", (status, message) => {
        expect(describeApiError(failed(status, { message: "Server words" })).message).toBe(
            [403, 503].includes(status) ? "Server words" : message,
        );
    });

    it.each([
        ["1", "1 second"],
        ["45", "45 seconds"],
        ["60", "1 minute"],
        ["61", "2 minutes"],
        ["900", "15 minutes"],
        ["0", "1 second"],
        ["Fri, 25 Dec 2026 07:00:00 GMT", "a minute"],
        ["", "a minute"],
        [undefined, "a minute"],
    ])("says how long to wait after too many attempts (Retry-After: %s)", (header, wait) => {
        const error = failed(429, { message: "Too Many Attempts." });
        error.response.headers = { "retry-after": header };
        expect(describeApiError(error).message).toBe(`Too many attempts. Try again in ${wait}.`);
    });

    it("words Laravel's own 503 as a fault", () => {
        expect(describeApiError(failed(503, { message: "Service Unavailable" })).message).toBe(
            "Something went wrong on our side. Try again.",
        );
    });

    it("words Laravel's own 403 as no access", () => {
        const error = failed(403, { message: "This action is unauthorized." });
        expect(describeApiError(error).message).toBe("You don't have access to this.");
    });

    it("shows the API's own 403 message, such as a password to change", () => {
        const error = failed(403, { message: "Choose a new password to continue." });
        expect(describeApiError(error).message).toBe("Choose a new password to continue.");
    });

    it("passes on the terms of a 403 for a finalized term, and only those (T-JM-211)", () => {
        const body = { message: "Prelim is finalized.", terms: ["prelim"] };
        expect(describeApiError(failed(403, body)).terms).toEqual(["prelim"]);
        expect(describeApiError(failed(403, { message: "Finalized." }))).not.toHaveProperty(
            "terms",
        );
    });

    it("offers Try again for server errors and too many attempts only", () => {
        expect(describeApiError(failed(500)).canRetry).toBe(true);
        expect(describeApiError(failed(429)).canRetry).toBe(true);
        expect(describeApiError(failed(404)).canRetry).toBe(false);
    });
});
