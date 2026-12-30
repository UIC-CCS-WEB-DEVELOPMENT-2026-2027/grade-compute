// The display choices of F21 and F29 (spec/features.md), shared by every screen.
// They are saved on the account (profiles.display_preferences, spec/api.md
// §5.2), and this browser keeps a copy (compugrade-display) so the first
// screen, the sign-in page included, draws with them:
// - startDisplayPreferences() applies the copy before React draws (main.jsx),
//   then, each time an account signs in, reads its profile and applies the
//   account's value, which replaces the copy.
// - Signing out keeps the copy; Delete my account removes it
//   (clearDisplayPreferences).
// Each option is an attribute on <html> that index.css switches on, for
// example data-reading="easier" (Easier reading) or data-view="simple" (Simple
// view, which only a student's screens follow: isSimpleView).
import { useSyncExternalStore } from "react";
import { isFresh, loadShared, peekCached } from "@/services/apiCache";
import { getSession, isConsentMissing, subscribeSession } from "@/services/auth";
import { fetchProfile } from "@/services/profile";

// The profile's read, shared with Settings (useApiData(["profile"])). A fresh
// answer, kept across a reload too, is reused instead of asking again, so
// reloading stays inside the API's rate limit (spec/api.md §3).
const PROFILE_KEY = JSON.stringify(["profile"]);

function readProfile() {
    if (isFresh(PROFILE_KEY)) return Promise.resolve(peekCached(PROFILE_KEY));
    const { promise, release } = loadShared(PROFILE_KEY, (signal) => fetchProfile({ signal }));
    return promise.finally(release);
}

export const DISPLAY_STORAGE_KEY = "compugrade-display";

// Simple view is for students. While the session loads nobody knows the role
// yet, so this browser's copy counts: a student's reload doesn't change view.
function isStudentScreen() {
    const { status, user } = getSession();
    return user ? user.role === "student" : status === "loading";
}

// Each option, the attribute it sets, the values it may have and, if it isn't
// for every screen, when it applies.
const OPTIONS = {
    reading: { attribute: "data-reading", values: ["easier"] },
    view: { attribute: "data-view", values: ["simple"], applies: isStudentScreen },
};

// Only the options and values that exist; anything else is the default.
function clean(preferences) {
    const result = {};
    if (!preferences || typeof preferences !== "object") return result;
    for (const [option, { values }] of Object.entries(OPTIONS)) {
        if (values.includes(preferences[option])) result[option] = preferences[option];
    }
    return result;
}

function readStored() {
    try {
        return clean(JSON.parse(localStorage.getItem(DISPLAY_STORAGE_KEY)));
    } catch {
        // Blocked or unreadable: every option at its default.
        return {};
    }
}

let preferences = readStored();
const listeners = new Set();

function applyToPage() {
    const root = document.documentElement;
    for (const [option, { attribute, applies }] of Object.entries(OPTIONS)) {
        if (preferences[option] && (applies?.() ?? true))
            root.setAttribute(attribute, preferences[option]);
        else root.removeAttribute(attribute);
    }
}

// Applies the account's choices (a profile's displayPreferences) to every
// screen and keeps them as this browser's copy.
export function setDisplayPreferences(next) {
    preferences = clean(next);
    try {
        if (Object.keys(preferences).length) {
            localStorage.setItem(DISPLAY_STORAGE_KEY, JSON.stringify(preferences));
        } else {
            localStorage.removeItem(DISPLAY_STORAGE_KEY);
        }
    } catch {
        // Not kept for the next visit, but still applied for this one.
    }
    applyToPage();
    listeners.forEach((listener) => listener());
}

// Delete my account: the copy goes, and every option is back at its default.
export function clearDisplayPreferences() {
    setDisplayPreferences({});
}

// The account whose choices were last read, so each sign-in reads them once.
let readFor = null;

function onSessionChange() {
    applyToPage();
    const { status, user } = getSession();
    if (status !== "signedIn") {
        if (status === "signedOut") readFor = null;
        return;
    }
    // The API keeps the profile back until the account agrees (F31).
    if (isConsentMissing(user) || readFor === user.id) return;
    readFor = user.id;
    readProfile().then(
        (profile) => {
            // Only if the same account is still signed in.
            const now = getSession();
            if (now.status === "signedIn" && now.user.id === user.id) {
                setDisplayPreferences(profile.displayPreferences);
            }
        },
        () => {
            // The copy stays; the next sign-in or reload reads them again.
            if (readFor === user.id) readFor = null;
        },
    );
}

// Once, before the first screen draws (main.jsx). Returns a function that
// stops following the session (for tests).
export function startDisplayPreferences() {
    preferences = readStored();
    readFor = null;
    applyToPage();
    listeners.forEach((listener) => listener());
    onSessionChange();
    return subscribeSession(onSessionChange);
}

function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function getPreferences() {
    return preferences;
}

// Whether the screens are in Simple view (F29) now. useSimpleView re-renders
// with it.
export function isSimpleView() {
    return preferences.view === "simple" && isStudentScreen();
}

// Calls listener after a choice or the session changes. Returns a function
// that stops it.
export function subscribeDisplay(listener) {
    const stops = [subscribe(listener), subscribeSession(listener)];
    return () => stops.forEach((stop) => stop());
}

// { reading, view } — re-renders when a choice changes.
export function useDisplayPreferences() {
    return useSyncExternalStore(subscribe, getPreferences, getPreferences);
}
