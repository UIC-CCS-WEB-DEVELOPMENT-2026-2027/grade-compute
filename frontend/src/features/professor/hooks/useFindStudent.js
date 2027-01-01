// Find a student in the class record (spec/roles/professor.md §11, T-JM-202):
// whether its field is open, what's typed, and which of the matches it's on.
import { useMemo, useRef, useState } from "react";
import { findStudents } from "@/features/professor/lib/recordFind";

// rows: the students, [{ id, name }], in the order shown. onGoTo(id): it came to
// a student. onClose(): it's closing. Returns { open(), inputRef, field }: field
// is RecordFind's props, or null while it's closed.
export function useFindStudent(rows, { onGoTo, onClose }) {
    const inputRef = useRef(null);
    const [find, setFind] = useState(null);
    const found = useMemo(() => (find ? findStudents(rows, find.text) : []), [rows, find]);

    function goTo(text, id) {
        setFind({ text, id });
        if (id !== null) onGoTo(id);
    }

    return {
        inputRef,
        open: () => {
            if (find) inputRef.current?.select();
            else setFind({ text: "", id: null });
        },
        close: () => setFind(null),
        field: find && {
            inputRef,
            text: find.text,
            place: found.indexOf(find.id),
            count: found.length,
            name: rows.find((row) => row.id === find.id)?.name ?? "",
            onText: (text) => goTo(text, findStudents(rows, text)[0] ?? null),
            onStep: (step) => {
                if (!found.length) return;
                const next = found.indexOf(find.id) + step + found.length;
                goTo(find.text, found[next % found.length]);
            },
            onClose: () => {
                setFind(null);
                onClose();
            },
        },
    };
}
