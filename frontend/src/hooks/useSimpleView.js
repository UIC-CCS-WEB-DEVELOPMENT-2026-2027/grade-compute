// Whether the screens are in Simple view (F29): the account's choice, for a
// student only. It re-renders when the choice or the account changes.
import { useSyncExternalStore } from "react";
import { isSimpleView, subscribeDisplay } from "@/hooks/useDisplayPreferences";

export function useSimpleView() {
    return useSyncExternalStore(subscribeDisplay, isSimpleView, isSimpleView);
}
