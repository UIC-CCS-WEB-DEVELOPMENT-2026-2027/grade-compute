// The signed-in user, shared by every screen (services/auth.js). The first
// screen that asks starts the check with GET /api/user.
import { useEffect, useSyncExternalStore } from "react";
import { getSession, loadSession, subscribeSession } from "@/services/auth";

export function useSession() {
    const session = useSyncExternalStore(subscribeSession, getSession);

    useEffect(() => {
        loadSession();
    }, []);

    return session;
}
