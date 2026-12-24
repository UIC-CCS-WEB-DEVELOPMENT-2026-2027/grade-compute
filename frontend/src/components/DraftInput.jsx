// The input of an InputGroup that keeps what the user types as a local
// draft and only reports it (onCommit) when the box loses focus or Enter is
// pressed.
// Nothing is saved while typing, so grades are not recalculated (and the
// target celebration does not fire) for half-typed values like "8" on the
// way to "85". Escape throws the draft away.
// A text that isn't allowed stays in the box while it has the focus, so the
// user can correct it, and is never saved: neither is what was typed before
// it, or a "25" out of 20 would save the 2.
//
// value:          the saved value shown when the box is not being edited.
// onCommit(text): called once with the final text, only if it changed.
// acceptTyping(text): optional; called with each text typed, returns false
//                 for one that can't be saved.
// Any other props (type, aria-*, placeholder, ...) go to the input.
// Render it inside an InputGroup.
import { useRef, useState } from "react";
import { InputGroupInput } from "@/components/ui/input-group";

export function DraftInput({ value, onCommit, acceptTyping, onBlur, onKeyDown, ...inputProps }) {
    const savedText = value === null || value === undefined ? "" : String(value);
    const [draft, setDraft] = useState(null);
    const [isRefused, setIsRefused] = useState(false);
    const cancelled = useRef(false);

    function endDraft() {
        setDraft(null);
        setIsRefused(false);
    }

    function commit() {
        if (cancelled.current) {
            cancelled.current = false;
            endDraft();
            return;
        }
        if (draft !== null && !isRefused && draft !== savedText) onCommit(draft);
        endDraft();
    }

    return (
        <InputGroupInput
            {...inputProps}
            value={draft ?? savedText}
            onChange={(event) => {
                const text = event.target.value;
                setIsRefused(acceptTyping ? !acceptTyping(text) : false);
                setDraft(text);
            }}
            onBlur={(event) => {
                commit();
                onBlur?.(event);
            }}
            onKeyDown={(event) => {
                if (event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.blur();
                } else if (event.key === "Escape") {
                    cancelled.current = true;
                    event.currentTarget.blur();
                }
                onKeyDown?.(event);
            }}
        />
    );
}
