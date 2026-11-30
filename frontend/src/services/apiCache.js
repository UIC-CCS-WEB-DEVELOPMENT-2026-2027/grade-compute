// Reads shared between the screens that are open, so the app stays inside the
// API's 60 requests a minute (spec/api.md §3). The sidebar, the header and a
// page often read the same thing at once, and moving between pages reads it
// again:
// - one request per read at a time: screens asking for the same key while it
//   is on its way share it. It is cancelled only when no screen needs it.
// - an answer is reused for 30 seconds, and kept to show while a newer one
//   loads.
// - any write clears it (notifyDataChanged), so a saved change is read again.
// - signing in or out forgets it, so no one sees the last user's data.
// Keys are the JSON text of useApiData's keys.
const FRESH_FOR_MS = 30_000;

const entries = new Map();
// Raised by every write. An answer to a request sent before a write isn't kept.
let generation = 0;

function entryFor(key) {
    if (!entries.has(key)) entries.set(key, { data: undefined, at: 0, inflight: null });
    return entries.get(key);
}

// The last answer for this key, or undefined.
export function peekCached(key) {
    return entries.get(key)?.data;
}

export function isFresh(key, now = Date.now()) {
    const entry = entries.get(key);
    return entry?.data !== undefined && now - entry.at < FRESH_FOR_MS;
}

// Starts load(signal) for this key, or joins the request already on its way.
// Returns { promise, release }; call release() when the screen no longer
// needs the answer.
export function loadShared(key, load) {
    const entry = entryFor(key);
    if (!entry.inflight) {
        const controller = new AbortController();
        const sentIn = generation;
        const inflight = { controller, users: 0 };
        inflight.promise = Promise.resolve()
            .then(() => load(controller.signal))
            .then((data) => {
                if (sentIn === generation) {
                    entry.data = data;
                    entry.at = Date.now();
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

// After a write: nothing cached is fresh any more.
export function clearCache() {
    generation += 1;
    for (const entry of entries.values()) {
        entry.at = 0;
        entry.inflight = null;
    }
}

// Signing in or out: forget every answer.
export function forgetCache() {
    generation += 1;
    entries.clear();
}
