import { useEffect } from "react";
import { useLocation } from "react-router-dom";

// Moves focus to the page's heading after a link that only changes the query
// and goes away when followed: "Plan <term>" on the goal pages (F9, F29).
// RouteChangeFocus acts on a new path only. The link asks for it with
// state={FOCUS_HEADING}.
export const FOCUS_HEADING = { focusHeading: true };

export function useFocusHeading() {
    const { key, state } = useLocation();
    useEffect(() => {
        if (!state?.focusHeading) return;
        const heading = document.querySelector("main h1");
        heading?.setAttribute("tabindex", "-1");
        heading?.focus({ preventScroll: true });
    }, [key, state]);
}
