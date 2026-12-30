// Reads data from the API for a screen (spec/api.md §6). It replaces useDb.
//
// key: what is being read, for example ["enrolment", 12]. The read runs
//   again when it changes, and the old answer is no longer shown. null skips
//   the read (nothing to read yet). Screens that read the same key share the
//   request and its answer (services/apiCache.js).
// load(signal): the services/ call, passed the AbortController signal. The
//   read is cancelled when no open screen needs it any more, so a slow
//   answer never lands on a screen that has moved on.
// live: read again, keeping the current data on screen, after a write in the
//   app that changed it (notifyDataChanged). When writes that name what they
//   change follow each other, it reads at once after the first, then at most
//   every 5 seconds, and once more after the last (spec/api.md §6). A failed
//   one keeps the data, and the page says so (StaleNotice).
// snapshot: for a screen that changes the data as the user types, where a
//   later read would put older values back. It waits for the saves on their
//   way, shows nothing older while it waits, and isn't read again after a
//   write. If its read fails, the last answer shows and the page says so.
//
// Returns { data, error, isLoading, isSlow, reload, setData }:
//   isLoading  nothing to show yet (show a Skeleton)
//   isSlow     no answer after 5 seconds ("Starting the server…")
//   error      the failed read, for describeApiError or LoadError
//   reload()   read again now (Try again)
//   setData    replace the data with a write's answer, without a new read
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import axios from "axios";
import { DATA_CHANGED_EVENT, SLOW_AFTER_MS } from "@/services/api";
import {
    isChanged,
    isFresh,
    isWriting,
    loadShared,
    peekCached,
    whenWritesFinish,
} from "@/services/apiCache";
import { addStaleRead } from "@/services/staleReads";

const REFRESH_EVERY_MS = 5_000;

export function useApiData(key, load, { live = true, snapshot = false } = {}) {
    const keyText = key === null ? null : JSON.stringify(key);
    const [version, setVersion] = useState(0);
    const request = keyText === null ? null : `${keyText}#${version}`;
    const [result, setResult] = useState({
        key: null,
        request: null,
        data: undefined,
        error: null,
    });
    const [slowRequest, setSlowRequest] = useState(null);
    // The request that must ask the API even if a fresh answer is cached.
    const forcedRequest = useRef(null);
    // A read sent before a later write: its answer would undo that write on
    // screen, and another read follows.
    const outdatedRequest = useRef(null);
    const currentRequest = useRef(request);
    // What the screen shows now, which can be the kept answer of a read that is
    // still on its way.
    const shown = useRef({ key: null, data: undefined });
    const runLoad = useEffectEvent((signal) => load(signal));

    useEffect(() => {
        if (request === null) return undefined;
        const requestKey = request.slice(0, request.lastIndexOf("#"));
        currentRequest.current = request;
        // This read is sent now, after every write so far. Coming back to a key
        // starts the same request again, so an old mark would drop its answer.
        outdatedRequest.current = null;
        let active = true;
        const finish = (next) => {
            if (!active || outdatedRequest.current === request) return;
            setResult((previous) => ({
                key: requestKey,
                request,
                data: previous.key === requestKey ? previous.data : peekCached(requestKey),
                error: null,
                ...next,
            }));
        };

        let timer = null;
        let release = () => {};
        const waitForAnswer = () => {
            timer ??= setTimeout(() => setSlowRequest(request), SLOW_AFTER_MS);
        };
        const read = () => {
            if (forcedRequest.current !== request && isFresh(requestKey)) {
                Promise.resolve().then(() => finish({ data: peekCached(requestKey) }));
                return;
            }
            waitForAnswer();
            const shared = loadShared(requestKey, (signal) => runLoad(signal));
            release = shared.release;
            shared.promise.then(
                (data) => finish({ data }),
                (error) => {
                    if (!axios.isCancel(error)) finish({ error });
                },
            );
        };

        if (snapshot && isWriting()) {
            waitForAnswer();
            whenWritesFinish().then(() => {
                if (active) read();
            });
        } else {
            read();
        }

        return () => {
            active = false;
            clearTimeout(timer);
            release();
        };
    }, [request, snapshot]);

    useEffect(() => {
        if (!live || snapshot || keyText === null) return undefined;
        // While the timer runs, a refresh was made in the last 5 seconds.
        let timer = null;
        let isWaiting = false;
        function refresh() {
            clearTimeout(timer);
            isWaiting = false;
            timer = setTimeout(() => {
                timer = null;
                if (isWaiting) refresh();
            }, REFRESH_EVERY_MS);
            setVersion((value) => value + 1);
        }
        function handleChange({ detail }) {
            if (!isChanged(keyText, detail.changed)) return;
            // Nothing on screen yet, or a write that can't be told apart: now.
            if (timer === null || !detail.changed || shown.current.data === undefined) {
                refresh();
                return;
            }
            isWaiting = true;
            outdatedRequest.current = currentRequest.current;
        }
        window.addEventListener(DATA_CHANGED_EVENT, handleChange);
        return () => {
            clearTimeout(timer);
            window.removeEventListener(DATA_CHANGED_EVENT, handleChange);
        };
    }, [live, snapshot, keyText]);

    const reload = useCallback(() => {
        setVersion((value) => {
            forcedRequest.current = `${keyText}#${value + 1}`;
            return value + 1;
        });
    }, [keyText]);
    const setData = useCallback(
        (update) => {
            const { key: shownKey, data: shownData } = shown.current;
            // A late answer about something the screen has moved on from.
            if (shownKey !== keyText) return;
            setResult((previous) => {
                const current = previous.key === keyText ? previous.data : shownData;
                const isUpdater = typeof update === "function";
                // Nothing on screen to change: the answer on its way has it.
                if (isUpdater && current === undefined) return previous;
                return { ...previous, key: keyText, data: isUpdater ? update(current) : update };
            });
        },
        [keyText],
    );

    const sameKey = keyText !== null && result.key === keyText;
    const kept = keyText === null || snapshot ? undefined : peekCached(keyText);
    const data = sameKey ? result.data : kept;
    const answered = result.request === request;
    const error = answered ? result.error : null;
    const isStale = Boolean(error) && data !== undefined;
    useEffect(() => {
        shown.current = { key: keyText, data };
    });
    useEffect(() => (isStale ? addStaleRead(reload) : undefined), [isStale, reload]);
    return {
        data,
        error,
        isLoading: request !== null && data === undefined && !answered,
        isSlow: request !== null && !answered && slowRequest === request,
        reload,
        setData,
    };
}
