// The one Axios instance the app calls the Laravel API with (spec/api.md §6).
// No component calls Axios itself: the files in services/ call this, and
// screens call them.
//
// - Sanctum's cookie sign-in: the cookies go with every request
//   (withCredentials) and Axios copies the XSRF-TOKEN cookie into the
//   X-XSRF-TOKEN header (withXSRFToken). The cookie is fetched before the
//   first write.
// - A sleeping host: a request waits 20 seconds, or 90 while the host may be
//   waking up (no answer in the last 10 minutes). Screens show "Starting the
//   server…" after 5 seconds (useApiData, useApiAction).
// - A read is retried once after a network error or a 502, 503 or 504. A
//   write never is: it may have reached the server and lost its answer.
// - A reload while a write is on its way: the page reads everything again, and
//   once more after 3 seconds, when the server has finished saving.
// - 401 and 419 call the handler the app registers with onSessionExpired,
//   which sends the user to sign in and back (spec/api.md §4).
// - Every request names the account this tab shows (X-Account-Id). When
//   another one is signed in by now, the API saves nothing and answers 409,
//   and the handler registered with onAccountChanged shows that account
//   (spec/api.md §6, T-JM-166).
// - 403 for want of consent calls the handler registered with onConsentNeeded, which
//   reads the account again, so the screen that asks shows (F31, T-JM-128).
// - A refusal of a request sent before a newer sign-in or sign-out says
//   nothing about the account now on screen, so it calls no handler. Only a
//   save refused for another account does (isLate): the user still has to know.
import axios from "axios";
import {
    clearCache,
    finishWrite,
    forgetCutOffWrite,
    startWrite,
    wasWriteCutOff,
} from "@/services/apiCache";
import { ACCOUNT_CHANGED, CONSENT_NEEDED } from "@/services/apiErrors";

const API_TIMEOUT_MS = 20_000;
const WAKING_TIMEOUT_MS = 90_000;
export const SLOW_AFTER_MS = 5_000;

const REREAD_AFTER_MS = 3_000;

// The free host sleeps after about 15 minutes without traffic.
const HOST_AWAKE_FOR_MS = 10 * 60 * 1000;
const RETRY_STATUSES = new Set([502, 503, 504]);
const READ_METHODS = new Set(["get", "head", "options"]);

// Sent after every write, so screens that show the same records read them
// again (useApiData's live option).
export const DATA_CHANGED_EVENT = "compugrade-data-changed";

export const api = axios.create({
    baseURL: "/api",
    withCredentials: true,
    withXSRFToken: true,
    headers: { Accept: "application/json" },
});

let lastAnswerAt = null;
let csrfReady = false;
let sessionExpiredHandler = null;
let accountChangedHandler = null;
let consentNeededHandler = null;
// The account this tab shows, and how often that changed.
let account = { id: null, changes: 0 };

function isRead(config) {
    return READ_METHODS.has((config.method ?? "get").toLowerCase());
}

// GET /sanctum/csrf-cookie, which sets the XSRF-TOKEN cookie. It is outside
// /api, so baseURL is cleared for it.
async function ensureCsrfCookie() {
    if (csrfReady) return;
    await api.get("/sanctum/csrf-cookie", { baseURL: "" });
    csrfReady = true;
}

// handler() runs on a 401 or 419, unless the request was sent with
// skipSessionRedirect (checking who is signed in, signing in). Returns a
// function that removes it.
export function onSessionExpired(handler) {
    sessionExpiredHandler = handler;
    return () => {
        if (sessionExpiredHandler === handler) sessionExpiredHandler = null;
    };
}

// handler({ isWrite, isLate }) runs when the API refused a request because
// another account is signed in on this browser. isLate: that account shows by now.
export function onAccountChanged(handler) {
    accountChangedHandler = handler;
}

// handler() runs when the API refused a request because nobody has agreed to the
// Privacy Notice for the account, or took it back.
export function onConsentNeeded(handler) {
    consentNeededHandler = handler;
}

// The account this tab shows from now on (its id), or null for none
// (services/auth.js).
export function setAccount(id) {
    if (id !== account.id) account = { id, changes: account.changes + 1 };
}

// Sends a write that needs no session (send returns its request) once more after a 419,
// which only says that the CSRF token expired: the second try fetches a new one.
export async function sendWithNewToken(send) {
    try {
        return await send();
    } catch (error) {
        if (error.response?.status !== 419) throw error;
        return send();
    }
}

// Called as soon as the sign-in page opens, so a sleeping host starts waking
// while the user types (spec/api.md §6). It asks for the CSRF cookie, which
// sign-in needs anyway: /sanctum reaches the API through the Vite proxy and
// the hosted rewrites, where /up doesn't. Its answer isn't needed.
export function wakeHost() {
    ensureCsrfCookie().catch(() => {});
}

// After a write: what it changed isn't fresh any more (services/apiCache.js),
// and the screens showing it read it again. changed names it, for example
// [["enrolment", 12], ["enrolments"]] (apiCache's isChanged). Writes that can
// follow each other quickly name what they change, so they stay inside the 60
// requests a minute; without it, every open screen reads everything again.
export function notifyDataChanged(changed = null) {
    clearCache(changed);
    window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT, { detail: { changed } }));
}

if (wasWriteCutOff()) {
    setTimeout(() => {
        forgetCutOffWrite();
        notifyDataChanged();
    }, REREAD_AFTER_MS);
}

function isHostAwake(now = Date.now()) {
    return lastAnswerAt !== null && now - lastAnswerAt < HOST_AWAKE_FOR_MS;
}

api.interceptors.request.use(async (config) => {
    // A retried read keeps the account it was first sent for.
    if (config.accountChanges === undefined) {
        config.accountChanges = account.changes;
        if (account.id !== null) config.headers.set("X-Account-Id", String(account.id));
    }
    if (!config.timeout) config.timeout = isHostAwake() ? API_TIMEOUT_MS : WAKING_TIMEOUT_MS;
    if (!isRead(config)) {
        // On its way from here, also while it waits for the cookie.
        startWrite();
        try {
            await ensureCsrfCookie();
        } catch (error) {
            finishWrite();
            throw error;
        }
    }
    return config;
});

api.interceptors.response.use(
    (response) => {
        lastAnswerAt = Date.now();
        if (!isRead(response.config)) finishWrite();
        return response;
    },
    async (error) => {
        if (error.config && !isRead(error.config)) finishWrite();
        if (axios.isCancel(error) || !error.config) throw error;
        if (error.response) lastAnswerAt = Date.now();

        const { config } = error;
        const status = error.response?.status;
        const networkError = !error.response && error.code === axios.AxiosError.ERR_NETWORK;
        if (isRead(config) && !config.retried && (networkError || RETRY_STATUSES.has(status))) {
            config.retried = true;
            return api.request(config);
        }

        const isForThisAccount = config.accountChanges === account.changes;
        if (status === 401 || status === 419) {
            // A 419 means the CSRF token expired with the session.
            csrfReady = false;
            if (!config.skipSessionRedirect && isForThisAccount) sessionExpiredHandler?.();
        }
        if (status === 403 && error.response.data?.message === CONSENT_NEEDED && isForThisAccount) {
            consentNeededHandler?.();
        }
        if (status === 409 && error.response.data?.message === ACCOUNT_CHANGED) {
            accountChangedHandler?.({ isWrite: !isRead(config), isLate: !isForThisAccount });
        }
        throw error;
    },
);
