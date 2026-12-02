// A set of names kept in this browser's localStorage, such as the class
// record's collapsed columns (spec/roles/professor.md §11, T-JM-88). Nothing is
// stored on the account.
import { useState } from "react";

function read(key) {
    try {
        const stored = JSON.parse(localStorage.getItem(key) ?? "[]");
        if (Array.isArray(stored))
            return new Set(stored.filter((item) => typeof item === "string"));
    } catch {
        // Unreadable or blocked: start empty.
    }
    return new Set();
}

// Returns [set, toggle(name)].
export function useStoredSet(key) {
    const [value, setValue] = useState(() => read(key));

    function toggle(name) {
        const next = new Set(value);
        if (next.has(name)) next.delete(name);
        else next.add(name);
        setValue(next);
        try {
            localStorage.setItem(key, JSON.stringify([...next]));
        } catch {
            // Storage blocked: the choice lasts until the page closes.
        }
    }

    return [value, toggle];
}
