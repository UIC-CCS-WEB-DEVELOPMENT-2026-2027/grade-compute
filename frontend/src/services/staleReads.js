// The open screens' reads that failed while their older data stays on screen
// (spec/api.md §6): useApiData adds and removes them, and StaleNotice says so
// on the page.
const reads = new Map();
const listeners = new Set();
let count = 0;

function changed() {
    count = reads.size;
    for (const listener of listeners) listener();
}

// reload(): reads it again. Returns a function that takes it away.
export function addStaleRead(reload) {
    const id = Symbol("stale read");
    reads.set(id, reload);
    changed();
    return () => {
        reads.delete(id);
        changed();
    };
}

export function retryStaleReads() {
    for (const reload of [...reads.values()]) reload();
}

export function countStaleReads() {
    return count;
}

export function subscribeStaleReads(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
