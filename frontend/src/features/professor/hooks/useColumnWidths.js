// The widths a professor gave a class record's columns
// (spec/roles/professor.md §11, T-JM-203), kept in this browser's localStorage
// for each class. Nothing is stored on the account.
import { useState } from "react";
import { parseWidths, withWidth } from "@/features/professor/lib/recordWidths";

function read(key) {
    try {
        return parseWidths(localStorage.getItem(key));
    } catch {
        // Storage blocked: every column starts at its own width.
        return {};
    }
}

// Returns [widths, setWidth(column, px)]: { column: px } for those that were
// changed; null puts a column back to its own width.
export function useColumnWidths(classId) {
    const key = `compugrade-record-widths-${classId}`;
    const [widths, setWidths] = useState(() => read(key));

    function setWidth(column, px) {
        const next = withWidth(widths, column, px);
        setWidths(next);
        try {
            localStorage.setItem(key, JSON.stringify(next));
        } catch {
            // Storage blocked: the width lasts until the page closes.
        }
    }

    return [widths, setWidth];
}
