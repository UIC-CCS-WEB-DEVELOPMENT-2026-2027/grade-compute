// Who is signed in, through the API (spec/api.md §5.1, F1). Sanctum keeps
// the session in a cookie; this module keeps what the screens need to know
// about it, shared by every screen (read it with useSession).
//
// status: "loading" (not known yet), "signedIn" (user is the account from
// GET /api/user), "signedOut", or "error" (the API couldn't be asked; error
// says why). isSlow: no answer after 5 seconds.
import { SLOW_AFTER_MS, api, onSessionExpired } from "@/services/api";
import { forgetCache, ownCache } from "@/services/apiCache";

const SIGNED_OUT = { status: "signedOut", user: null, error: null, isSlow: false };

let session = { status: "loading", user: null, error: null, isSlow: false };
let loading = null;
const listeners = new Set();

// The tabs of a browser share the sign-in cookie: once another tab signs in
// with another account, whatever this one saves would go into that account.
// So a tab that signs in tells the others, and one showing another account
// asks the API who is signed in now.
const tabs =
    typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("compugrade-account");

if (tabs) {
    tabs.onmessage = ({ data }) => {
        if (session.user && session.user.id !== data.userId) loadSession({ force: true });
    };
}

function setSignedIn(user) {
    setSession({ status: "signedIn", user, error: null, isSlow: false });
    tabs?.postMessage({ userId: user.id });
}

function setSession(next) {
    // Nothing read for another account, or for none, may show. On a reload
    // the answers this tab kept for the same account stay (apiCache.js).
    if (next.status === "signedIn") ownCache(next.user?.id ?? null);
    else if (next.status === "signedOut") forgetCache();
    session = next;
    listeners.forEach((listener) => listener());
}

export function getSession() {
    return session;
}

export function subscribeSession(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

// Asks the API who is signed in, once. force: ask again (Try again, or
// after the account changed), cancelling a check still on its way. A 401
// means nobody is.
export function loadSession({ force = false } = {}) {
    if (loading && !force) return loading.promise;
    if (!force && session.status !== "loading") return Promise.resolve(session);

    loading?.controller.abort();
    const controller = new AbortController();
    setSession({ ...session, status: "loading", error: null, isSlow: false });
    const timer = setTimeout(() => {
        if (session.status === "loading") setSession({ ...session, isSlow: true });
    }, SLOW_AFTER_MS);
    const current = { controller };
    current.promise = api
        .get("/user", { skipSessionRedirect: true, signal: controller.signal })
        .then(
            (response) =>
                setSession({
                    status: "signedIn",
                    user: response.data.data,
                    error: null,
                    isSlow: false,
                }),
            (error) => {
                if (controller.signal.aborted) return;
                setSession(
                    error.response?.status === 401
                        ? SIGNED_OUT
                        : { status: "error", user: null, error, isSlow: false },
                );
            },
        )
        .then(() => session)
        .finally(() => {
            clearTimeout(timer);
            if (loading === current) loading = null;
        });
    loading = current;
    return current.promise;
}

// POST /api/login. Returns the user; a failure throws for describeApiError
// (422: "The email or password is incorrect."; 403: a deactivated account).
export async function signIn({ email, password }) {
    const response = await api.post("/login", { email, password }, { skipSessionRedirect: true });
    const user = response.data.data;
    setSignedIn(user);
    return user;
}

// POST /api/register: creates the account and signs it in. Returns the user.
// displayPreferences: how the screens look ({ view: "simple" }), if chosen.
export async function register({
    name,
    email,
    password,
    passwordConfirmation,
    role,
    displayPreferences,
}) {
    const response = await api.post(
        "/register",
        { name, email, password, passwordConfirmation, role, displayPreferences },
        { skipSessionRedirect: true },
    );
    const user = response.data.data;
    setSignedIn(user);
    return user;
}

// POST /api/logout. The screens count the user as signed out even if the
// answer is lost: the session then ends on its own (SESSION_LIFETIME).
export async function signOut() {
    try {
        await api.post("/logout", undefined, { skipSessionRedirect: true });
    } catch {
        // Nothing to show: the user asked to leave, and they have.
    } finally {
        setSession(SIGNED_OUT);
    }
}

// A 401 or 419 from any other request: the session has ended, so the guard
// (RequireStudent) sends the user to sign in and back.
onSessionExpired(() => setSession(SIGNED_OUT));

// Keys the browser database used to keep (spec/data-model.md §5). Nothing
// reads them now, so they are deleted wherever they are still found.
const OLD_KEYS = [
    "compugrade_db",
    "activeUserId",
    "compugrade-account",
    "compugrade-profile",
    "compugrade-password",
    "compugrade-settings-theme",
];

export function removeOldStorage() {
    try {
        OLD_KEYS.forEach((key) => localStorage.removeItem(key));
    } catch {
        // Storage blocked: there is nothing to remove.
    }
}
