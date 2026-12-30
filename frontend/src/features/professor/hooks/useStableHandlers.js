// Handlers that stay the same functions for as long as the component shows,
// and always run the latest ones, so a part drawn with memo() isn't drawn again
// only because its handlers were made again (T-JM-200).
import { useLayoutEffect, useRef, useState } from "react";

// handlers: { name: function }, always with the same names, called from events
// only (never while drawing).
export function useStableHandlers(handlers) {
    const latest = useRef(handlers);
    useLayoutEffect(() => {
        latest.current = handlers;
    });
    const [names] = useState(() => Object.keys(handlers));
    const [stable] = useState(() =>
        Object.fromEntries(names.map((name) => [name, (...args) => latest.current[name](...args)])),
    );
    return stable;
}
