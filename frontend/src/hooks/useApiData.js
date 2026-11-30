// Reads data from the API for a screen (spec/api.md §6). It replaces useDb.
//
// key: what is being read, for example ["enrolment", 12]. The read runs
//   again when it changes, and the old answer is no longer shown. null skips
//   the read (nothing to read yet).
// load(signal): the services/ call, passed the AbortController signal. The
//   read is cancelled when the screen closes or the key changes, so a slow
//   answer never lands on a screen that has moved on.
// live: read again, keeping the current data on screen, after any write in
//   the app (notifyDataChanged), as useDb did on saveDb's event.
//
// Returns { data, error, isLoading, isSlow, reload, setData }:
//   isLoading  nothing to show yet (show a Skeleton)
//   isSlow     no answer after 5 seconds ("Starting the server…")
//   error      the failed read, for describeApiError or LoadError
//   setData    replace the data with a write's answer, without a new read
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import axios from "axios";
import { DATA_CHANGED_EVENT, SLOW_AFTER_MS } from "@/services/api";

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
    const runLoad = useEffectEvent((signal) => load(signal));

    useEffect(() => {
        if (request === null) return undefined;
        const controller = new AbortController();
        const requestKey = request.slice(0, request.lastIndexOf("#"));
        const timer = setTimeout(() => setSlowRequest(request), SLOW_AFTER_MS);
        const finish = (next) => {
            clearTimeout(timer);
            setResult((previous) => ({
                key: requestKey,
                request,
                data: previous.key === requestKey ? previous.data : undefined,
                error: null,
                ...next,
            }));
        };

        Promise.resolve()
            .then(() => runLoad(controller.signal))
            .then(
                (data) => finish({ data }),
                (error) => {
                    if (!axios.isCancel(error) && !controller.signal.aborted) finish({ error });
                },
            );

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [request]);

    useEffect(() => {
        if (!live) return undefined;
        const refresh = () => setVersion((value) => value + 1);
        window.addEventListener(DATA_CHANGED_EVENT, refresh);
        return () => window.removeEventListener(DATA_CHANGED_EVENT, refresh);
    }, [live]);

    const reload = useCallback(() => setVersion((value) => value + 1), []);
    const setData = useCallback(
        (update) =>
            setResult((previous) => ({
                ...previous,
                data: typeof update === "function" ? update(previous.data) : update,
            })),
        [],
    );

    const sameKey = keyText !== null && result.key === keyText;
    const data = sameKey ? result.data : undefined;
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
