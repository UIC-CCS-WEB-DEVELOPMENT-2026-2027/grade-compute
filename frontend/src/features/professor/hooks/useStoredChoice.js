// A display choice of the class record kept in this browser's localStorage
// (spec/roles/professor.md §5: where the Number of items row goes), like the
// sidebar's minimised state. Nothing is stored on the account.
import { useState } from "react";

function read(key, fallback, allowed) {
    try {
        const stored = localStorage.getItem(key);
        if (allowed.includes(stored)) return stored;
    } catch {
        // Storage blocked: the default for this visit.
    }
    return fallback;
}

// key: the localStorage key. allowed: the values the choice takes; the first
// is the default. Returns [value, setValue].
export function useStoredChoice(key, allowed) {
    const [value, setValue] = useState(() => read(key, allowed[0], allowed));

    function choose(next) {
        setValue(next);
        try {
            localStorage.setItem(key, next);
        } catch {
            // Storage blocked: the choice lasts until the page closes.
        }
    }

    return [value, choose];
}
