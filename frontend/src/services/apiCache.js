// Reads shared between the screens that are open, so the app stays inside the
// API's 60 requests a minute (spec/api.md §3). The sidebar, the header and a
// page often read the same thing at once, and moving between pages reads it
// again:
// - one request per read at a time: screens asking for the same key while it
//   is on its way share it. It is cancelled only when no screen needs it.
// - an answer is reused for 30 seconds, and kept to show while a newer one
//   loads.
// - a write clears what it names (notifyDataChanged), or everything when it
//   names nothing, so a saved change is read again.
// - signing in or out forgets it, so no one sees the last user's data.
// - the answers are also kept in this tab's sessionStorage, so a reload
//   reuses them while they are fresh instead of asking again: reloading the
//   page over and over stays inside the limit too. They belong to one
//   account (ownCache), are deleted there once they aren't fresh (T-JM-166),
//   go when the tab closes, and are never shared with another tab.
// - a page reloaded while a write was on its way can't know what the server
//   saved, so nothing kept counts as fresh then (startWrite, wasWriteCutOff).
// Keys are the JSON text of useApiData's keys.
const FRESH_FOR_MS = 30_000;
const STORAGE_KEY = "compugrade-api-cache";
const WRITING_KEY = "compugrade-api-writing";

// The writes on their way. The tab's sessionStorage notes that there are
// some, and the note outlives a reload that cuts them off.
let writing = 0;
// Who waits for them to finish (whenWritesFinish).
let waiting = [];
let writeCutOff = false;
try {
    writeCutOff = sessionStorage.getItem(WRITING_KEY) !== null;
} catch {
    // Storage blocked: no answers are kept for a reload either.
}

export function startWrite() {
    writing += 1;
    try {
        sessionStorage.setItem(WRITING_KEY, "1");
    } catch {
        // As above.
    }
}

// Once a write has its answer, or failed.
export function finishWrite() {
    writing = Math.max(0, writing - 1);
    if (!writeCutOff) forgetWriting();
    if (writing > 0 || waiting.length === 0) return;
    const ready = waiting;
    waiting = [];
    // A moment later, once the write's service has said what it changed
    // (notifyDataChanged), so what they read next isn't the older answer.
    setTimeout(() => ready.forEach((resolve) => resolve()), 0);
}

export function isWriting() {
    return writing > 0;
}

// Resolves once every write on its way has its answer, or failed.
export function whenWritesFinish() {
    return isWriting() ? new Promise((resolve) => waiting.push(resolve)) : Promise.resolve();
}

function forgetWriting() {
    if (writing > 0) return;
    try {
        sessionStorage.removeItem(WRITING_KEY);
    } catch {
        // As above.
    }
}

// Whether the page was reloaded before a write had its answer.
export function wasWriteCutOff() {
    return writeCutOff;
}

// Once the server has had time to finish that write.
export function forgetCutOffWrite() {
    writeCutOff = false;
    forgetWriting();
}

// The saved answers ({ owner, entries: { key: { data, at } } }), or none.
function readStored() {
    try {
        return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) ?? { owner: null, entries: {} };
    } catch {
        return { owner: null, entries: {} };
    }
}

const isYoung = (at, now = Date.now()) => now - at < FRESH_FOR_MS;

const stored = readStored();
let owner = stored.owner;
const entries = new Map(
    Object.entries(stored.entries)
        .filter(([, saved]) => isYoung(saved.at))
        .map(([key, saved]) => [
            key,
            { data: saved.data, at: writeCutOff ? 0 : saved.at, inflight: null },
        ]),
);

// Keeps the fresh answers in the tab, and only them: it runs again when the
// oldest of them is no longer fresh.
let nextStore = null;
function store() {
    clearTimeout(nextStore);
    try {
        const saved = [...entries].filter(
            ([, entry]) => entry.data !== undefined && isYoung(entry.at),
        );
        if (saved.length === 0) {
            sessionStorage.removeItem(STORAGE_KEY);
            return;
        }
        sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                owner,
                entries: Object.fromEntries(
                    saved.map(([key, { data, at }]) => [key, { data, at }]),
                ),
            }),
        );
        const oldest = Math.min(...saved.map(([, entry]) => entry.at));
        nextStore = setTimeout(
            store,
            Math.min(FRESH_FOR_MS, Math.max(0, oldest + FRESH_FOR_MS - Date.now())),
        );
    } catch {
        // Storage full or blocked: the answers just aren't kept for a reload.
    }
}
// What a tab reopened or reloaded later still held.
store();

function entryFor(key) {
    if (!entries.has(key)) entries.set(key, { data: undefined, at: 0, inflight: null });
    return entries.get(key);
}

// Whether a write changed what this key reads. changed: what the write names,
// as the start of the keys it touches: [["enrolment", 12], ["enrolments"]] is
// that enrolment and every list of them. null is everything.
export function isChanged(key, changed) {
    if (!changed) return true;
    const parts = JSON.parse(key);
    return changed.some((start) =>
        start.every((part, index) => String(part) === String(parts[index])),
    );
}

// The last answer for this key, or undefined.
export function peekCached(key) {
    return entries.get(key)?.data;
}

export function isFresh(key, now = Date.now()) {
    const entry = entries.get(key);
    return entry?.data !== undefined && isYoung(entry.at, now);
}

// Starts load(signal) for this key, or joins the request already on its way.
// Returns { promise, release }; call release() when the screen no longer
// needs the answer.
export function loadShared(key, load) {
    const entry = entryFor(key);
    if (!entry.inflight) {
        const controller = new AbortController();
        const inflight = { controller, users: 0 };
        inflight.promise = Promise.resolve()
            .then(() => load(controller.signal))
            .then((data) => {
                // An answer to a request sent before a write isn't kept.
                if (entry.inflight === inflight) {
                    entry.data = data;
                    entry.at = Date.now();
                    store();
                }
                return data;
            })
            .finally(() => {
                if (entry.inflight === inflight) entry.inflight = null;
            });
        entry.inflight = inflight;
    }
    const inflight = entry.inflight;
    inflight.users += 1;

    let released = false;
    const release = () => {
        if (released) return;
        released = true;
        inflight.users -= 1;
        // A screen that mounts again at once (React's StrictMode, a quick
        // re-render) joins the same request instead of starting another.
        setTimeout(() => {
            if (inflight.users === 0 && entry.inflight === inflight) {
                inflight.controller.abort();
                entry.inflight = null;
            }
        }, 0);
    };
    return { promise: inflight.promise, release };
}

// After a write: nothing it changed is fresh any more (isChanged).
export function clearCache(changed = null) {
    for (const [key, entry] of entries) {
        if (!isChanged(key, changed)) continue;
        entry.at = 0;
        entry.inflight = null;
    }
    store();
}

// Signing in or out: forget every answer.
export function forgetCache() {
    for (const entry of entries.values()) entry.inflight = null;
    entries.clear();
    clearTimeout(nextStore);
    owner = null;
    try {
        sessionStorage.removeItem(STORAGE_KEY);
    } catch {
        // Nothing was kept.
    }
}

// The signed-in account (its id). Answers kept for another account, or for
// no one, are forgotten first.
export function ownCache(userId) {
    if (owner !== userId) {
        forgetCache();
        owner = userId;
    }
}
