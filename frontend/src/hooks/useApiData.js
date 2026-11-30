// Reads data from the API for a screen (spec/api.md §6). It replaces useDb.
//
// key: what is being read, for example ["enrolment", 12]. The read runs
//   again when it changes, and the old answer is no longer shown. null skips
//   the read (nothing to read yet). Screens that read the same key share the
//   request and its answer (services/apiCache.js).
// load(signal): the services/ call, passed the AbortController signal. The
//   read is cancelled when no open screen needs it any more, so a slow
//   answer never lands on a screen that has moved on.
// live: read again, keeping the current data on screen, after any write in
//   the app (notifyDataChanged), as useDb did on saveDb's event.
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
import { isFresh, loadShared, peekCached } from "@/services/apiCache";

export function useApiData(key, load, { live = true } = {}) {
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
    const runLoad = useEffectEvent((signal) => load(signal));

    useEffect(() => {
        if (request === null) return undefined;
        const requestKey = request.slice(0, request.lastIndexOf("#"));
        let active = true;
        const finish = (next) => {
            if (!active) return;
            setResult((previous) => ({
                key: requestKey,
                request,
                data: previous.key === requestKey ? previous.data : peekCached(requestKey),
                error: null,
                ...next,
            }));
        };

        if (forcedRequest.current !== request && isFresh(requestKey)) {
            Promise.resolve().then(() => finish({ data: peekCached(requestKey) }));
            return () => {
                active = false;
            };
        }

        const timer = setTimeout(() => setSlowRequest(request), SLOW_AFTER_MS);
        const shared = loadShared(requestKey, (signal) => runLoad(signal));
        shared.promise.then(
            (data) => finish({ data }),
            (error) => {
                if (!axios.isCancel(error)) finish({ error });
            },
        );

        return () => {
            active = false;
            clearTimeout(timer);
            shared.release();
        };
    }, [request]);

    useEffect(() => {
        if (!live) return undefined;
        const refresh = () => setVersion((value) => value + 1);
        window.addEventListener(DATA_CHANGED_EVENT, refresh);
        return () => window.removeEventListener(DATA_CHANGED_EVENT, refresh);
    }, [live]);

    const reload = useCallback(() => {
        setVersion((value) => {
            forcedRequest.current = `${keyText}#${value + 1}`;
            return value + 1;
        });
    }, [keyText]);
    const setData = useCallback(
        (update) =>
            setResult((previous) => ({
                ...previous,
                data: typeof update === "function" ? update(previous.data) : update,
            })),
        [],
    );

    const sameKey = keyText !== null && result.key === keyText;
    const data = sameKey ? result.data : keyText === null ? undefined : peekCached(keyText);
    const answered = result.request === request;
    const error = answered ? result.error : null;
    return {
        data,
        error,
        isLoading: request !== null && data === undefined && !answered,
        isSlow: request !== null && !answered && slowRequest === request,
        reload,
        setData,
    };
}
