// Who is signed in, through the API (spec/api.md §5.1, F1). Sanctum keeps
// the session in a cookie; this module keeps what the screens need to know
// about it, shared by every screen (read it with useSession).
//
// status: "loading" (not known yet), "signedIn" (user is the account from
// GET /api/user), "signedOut", "error" (the API couldn't be asked; error
// says why), "signingOut" or "signOutFailed" (the user may still be signed in).
// isSlow: no answer after 5 seconds. wasRefused: the account changed because the
// API refused a save from this tab, so the user is told (T-JM-166).
import { forgetLinkCode } from "@/lib/dom/keptLinkCode";
import {
    SLOW_AFTER_MS,
    api,
    notifyDataChanged,
    onAccountChanged,
    onConsentNeeded,
    onSessionExpired,
    setAccount,
} from "@/services/api";
import { forgetCache, ownCache } from "@/services/apiCache";

const SIGNED_OUT = { status: "signedOut", user: null, error: null, isSlow: false };

let session = { status: "loading", user: null, error: null, isSlow: false };
let loading = null;
// Whether the API refused a save since the account on screen was read.
let saveWasRefused = false;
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

// A check still on its way is about the account before this one.
function stopLoading() {
    loading?.controller.abort();
    loading = null;
}

function setSignedIn(user) {
    stopLoading();
    // Even the same account: this is a new sign-in, and an answer to a request
    // sent before it can't end it.
    setAccount(null);
    setSession({ status: "signedIn", user, error: null, isSlow: false });
    tabs?.postMessage({ userId: user.id });
}

function setSession(next) {
    // Nothing read for another account, or for none, may show. On a reload
    // the answers this tab kept for the same account stay (apiCache.js).
    if (next.status === "signedIn") {
        ownCache(next.user.id);
        setAccount(next.user.id);
    } else if (next.status === "signedOut") {
        forgetCache();
        setAccount(null);
        saveWasRefused = false;
    } else if (next.status === "signingOut") {
        forgetCache();
    }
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

    stopLoading();
    const controller = new AbortController();
    const current = { controller };
    loading = current;
    setSession({ ...session, status: "loading", error: null, isSlow: false });
    const timer = setTimeout(() => {
        if (loading === current) setSession({ ...session, isSlow: true });
    }, SLOW_AFTER_MS);
    current.promise = api
        .get("/user", { skipSessionRedirect: true, signal: controller.signal })
        .then(
            (response) => {
                if (loading !== current) return;
                setSession({
                    status: "signedIn",
                    user: response.data.data,
                    error: null,
                    isSlow: false,
                    wasRefused: saveWasRefused,
                });
                saveWasRefused = false;
            },
            (error) => {
                if (loading !== current) return;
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
// professorCode: the school's code, if a professor typed one (T-JM-171).
// isMinor, parentEmail, privacyAccepted: consent (lib/consent's toConsentFields).
export async function register({
    name,
    email,
    password,
    passwordConfirmation,
    role,
    displayPreferences,
    professorCode,
    isMinor,
    parentEmail,
    privacyAccepted,
}) {
    const response = await api.post(
        "/register",
        {
            name,
            email,
            password,
            passwordConfirmation,
            role,
            displayPreferences,
            professorCode,
            isMinor,
            parentEmail,
            privacyAccepted,
        },
        { skipSessionRedirect: true },
    );
    const user = response.data.data;
    setSignedIn(user);
    return user;
}

// GET /api/register/options: { professorCode: whether the site has one,
// emailCode: whether it confirms emails with a code }.
export async function fetchRegisterOptions({ signal } = {}) {
    const response = await api.get("/register/options", { skipSessionRedirect: true, signal });
    return response.data.data;
}

// POST /api/register/email-code: emails a code before the account is made
// (T-JM-177). Returns { email, confirmed }; confirmed: no code is needed.
export async function sendRegisterCode(email) {
    const response = await api.post(
        "/register/email-code",
        { email },
        { skipSessionRedirect: true },
    );
    return response.data.data;
}

// POST /api/register/email-code/check: the browser's session then remembers the
// email, for POST /api/register.
export async function checkRegisterCode(code) {
    const response = await api.post(
        "/register/email-code/check",
        { code },
        { skipSessionRedirect: true },
    );
    return response.data.data;
}

// POST /api/forgot-password: emails a link to set a new password (T-JM-125). The answer
// is the same whether or not an account uses the email.
export async function sendResetLink(email) {
    await api.post("/forgot-password", { email }, { skipSessionRedirect: true });
}

// POST /api/reset-password: saves the new password with what the link holds. It signs
// the account out everywhere, and nobody in.
export async function resetPassword({ email, token, password, passwordConfirmation }) {
    await api.post(
        "/reset-password",
        { email, token, password, passwordConfirmation },
        { skipSessionRedirect: true },
    );
}

// POST /api/user/email-code: emails a code to the signed-in user, or to another
// email that corrects theirs, with their password. Returns { email }.
export async function sendEmailCode({ email, currentPassword } = {}) {
    const response = await api.post("/user/email-code", { email, currentPassword });
    return response.data.data;
}

// POST /api/user/email-code/check: confirms the account's email, or its correction,
// which Settings shows too.
export async function confirmEmail(code) {
    const response = await api.post("/user/email-code/check", { code });
    const user = response.data.data;
    if (user.id === session.user?.id) updateUser(user);
    notifyDataChanged([["profile"]]);
}

// Changes what the screens know about the signed-in user, after a write.
export function updateUser(changes) {
    if (session.user) setSession({ ...session, user: { ...session.user, ...changes } });
}

// The user as the API returns them now, in place of what the screens knew.
export function replaceUser(user) {
    if (session.user?.id === user.id) setSession({ ...session, user });
}

// Whether the API answers nothing else until the account agrees to the Privacy
// Notice (F31). An older API, during a deploy, says nothing about consent.
export function isConsentMissing(user) {
    return Boolean(user.consent) && user.consent !== "given";
}

let refreshing = null;

// Asks again who is signed in, with the screen as it is: something changed
// elsewhere, for example a parent agreed (F31). A failure changes nothing, but a
// 401 signs out.
export function refreshUser() {
    const known = session.user;
    refreshing ??= api
        .get("/user")
        .then(
            // Not over what this tab saved meanwhile.
            ({ data }) => session.user === known && replaceUser(data.data),
            () => {},
        )
        .finally(() => {
            refreshing = null;
        });
    return refreshing;
}

// POST /api/user/verification: a professor who types the school's professor code
// is verified at once (T-JM-171).
export async function verifyProfessor(professorCode) {
    const response = await api.post("/user/verification", { professorCode });
    const user = response.data.data;
    if (user.id === session.user?.id) updateUser(user);
}

// POST /api/logout. The account's data leaves the screen at once
// (SignOutGate). Resolves to true once the API has signed the user out, or
// says nobody is signed in; otherwise the screen says it failed and calls this
// again to try again, or shows the other account that is signed in by now.
export async function signOut() {
    stopLoading();
    // The next person on this computer mustn't get the code of a student's link.
    forgetLinkCode();
    setSession({ status: "signingOut", user: null, error: null, isSlow: false });
    // Something else may take over meanwhile (onAccountChanged).
    const isStill = () => session.status === "signingOut";
    const timer = setTimeout(() => {
        if (isStill()) setSession({ ...session, isSlow: true });
    }, SLOW_AFTER_MS);
    const send = () =>
        api.post("/logout", undefined, { skipSessionRedirect: true }).catch((error) => {
            if (error.response?.status !== 401) throw error;
        });
    try {
        // A 419 only says that the CSRF token expired: once more, with a new one.
        await send().catch((error) => {
            if (error.response?.status !== 419) throw error;
            return send();
        });
        if (!isStill()) return false;
        setSession(SIGNED_OUT);
        return true;
    } catch (error) {
        if (isStill()) setSession({ status: "signOutFailed", user: null, error, isSlow: false });
        return false;
    } finally {
        clearTimeout(timer);
    }
}

// Once the user has read that a save was refused (wasRefused).
export function dismissRefusal() {
    setSession({ ...session, wasRefused: false });
}

// A 401 or 419 from any other request: the session has ended, so the guard
// (RequireStudent) sends the user to sign in and back.
onSessionExpired(() => setSession(SIGNED_OUT));

// Not when the screen says so already: asking again would change nothing.
onConsentNeeded(() => {
    if (session.user && !isConsentMissing(session.user)) refreshUser();
});

// The API refused a request because another account is signed in by now: this
// tab shows that one.
onAccountChanged(({ isWrite, isLate }) => {
    // The new account is already on screen: only a save still has to be told.
    if (isLate) {
        if (isWrite && session.user) setSession({ ...session, wasRefused: true });
        return;
    }
    if (isWrite) saveWasRefused = true;
    if (!loading) loadSession({ force: true });
});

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
