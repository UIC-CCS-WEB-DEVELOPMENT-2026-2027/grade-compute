// Runs one write to the API for a form or button (spec/api.md §6).
//
// A write can't be sent twice: while one is on its way, run() does nothing
// more, and `pending` lets the button show it's working and stay disabled.
// The button comes back when the answer arrives, whatever it is. A write is
// never retried by itself; the screen keeps what the user typed and offers
// "Try again".
//
// action(...args): the services/ call. run(...args) returns
//   { ok: true, data } or { ok: false, error }, where error comes from
//   describeApiError (null for a cancelled request).
// Returns { run, pending, isSlow, error, clearError }.
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { SLOW_AFTER_MS } from "@/services/api";
import { describeApiError } from "@/services/apiErrors";

export function useApiAction(action) {
    const actionRef = useRef(action);
    const pendingRef = useRef(false);
    const [state, setState] = useState({ pending: false, isSlow: false, error: null });

    useLayoutEffect(() => {
        actionRef.current = action;
    });

    const run = useCallback(async (...args) => {
        if (pendingRef.current) return { ok: false, error: null };
        pendingRef.current = true;
        setState({ pending: true, isSlow: false, error: null });
        const timer = setTimeout(
            () => setState((current) => (current.pending ? { ...current, isSlow: true } : current)),
            SLOW_AFTER_MS,
        );
        try {
            const data = await actionRef.current(...args);
            setState({ pending: false, isSlow: false, error: null });
            return { ok: true, data };
        } catch (failure) {
            const error = describeApiError(failure);
            setState({ pending: false, isSlow: false, error });
            return { ok: false, error };
        } finally {
            clearTimeout(timer);
            pendingRef.current = false;
        }
    }, []);

    const clearError = useCallback(
        () => setState((current) => (current.error ? { ...current, error: null } : current)),
        [],
    );

    return { run, clearError, ...state };
}
