// Whether something on the open page couldn't be refreshed
// (services/staleReads.js), and reading it again.
import { useSyncExternalStore } from "react";
import { countStaleReads, retryStaleReads, subscribeStaleReads } from "@/services/staleReads";

export function useStaleReads() {
    const count = useSyncExternalStore(subscribeStaleReads, countStaleReads);
    return { isStale: count > 0, retry: retryStaleReads };
}
