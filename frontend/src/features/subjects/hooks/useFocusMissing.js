// Moves the focus to the first answer that is missing in a part of the page, when
// the student tries to save without it. request: raised each time they try.
import { useEffect, useRef } from "react";

export function useFocusMissing(request) {
    const ref = useRef(null);
    useEffect(() => {
        if (request) ref.current?.querySelector('[aria-invalid="true"]')?.focus();
    }, [request]);
    return ref;
}
