// Route guard for every signed-in address (SPEC.md §6, T-JM-62): shows the
// page only to the roles it names. While the API is asked who is signed in,
// the page's shape shows as a skeleton. Anyone not signed in goes to the login
// page, which brings them back to the same path and query after signing in
// (spec/api.md §4); a signed-in account of another role goes to its own
// landing page. Before any page, a pending professor sees only that they're
// waiting for approval, and an account with a temporary password only the
// form to choose a new one. An account nobody agreed to the Privacy Notice for sees
// only the screen that asks (F31, T-JM-128). Signed-in pages share the sidebar state
// through AppSidebarProvider.
import { lazy, Suspense } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AppSidebarProvider } from "@/components/layout/AppSidebarProvider";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { ChooseNewPassword } from "@/features/auth/components/ChooseNewPassword";
import { useSession } from "@/hooks/useSession";
import { loadSession } from "@/services/auth";
import { PageLoading } from "./PageLoading";
import { homeFor } from "./roles";

const ConsentFirst = lazy(() =>
    import("@/pages/auth/ConsentFirst").then((m) => ({ default: m.ConsentFirst })),
);

// The page shell (sidebar, header, content) before the session is known.
function SessionLoading({ isSlow }) {
    return (
        <div className="flex min-h-dvh bg-background" aria-busy="true">
            <Skeleton className="hidden w-64 shrink-0 rounded-none md:block" />
            <div className="flex min-w-0 flex-1 flex-col gap-6 p-6">
                <Skeleton className="h-16 w-full" />
                <ServerStartingNotice show={isSlow} />
                <Skeleton className="h-48 w-full" />
                <Skeleton className="h-64 w-full" />
            </div>
        </div>
    );
}

// roles: the roles that may see the page.
export function RequireRole({ roles, children }) {
    const location = useLocation();
    const session = useSession();
    const user = session.user;

    if (session.status === "loading") return <SessionLoading isSlow={session.isSlow} />;
    if (session.status === "error") {
        return (
            <main className="flex min-h-dvh bg-background p-6">
                <LoadError
                    className="border-0"
                    what="Your account"
                    error={session.error}
                    onRetry={() => loadSession({ force: true })}
                />
            </main>
        );
    }
    if (!user) {
        return (
            <Navigate to="/" replace state={{ from: `${location.pathname}${location.search}` }} />
        );
    }
    if (user.mustChangePassword) return <ChooseNewPassword />;
    // An older API, during a deploy, says nothing about consent.
    if (user.consent && user.consent !== "given") {
        return (
            <Suspense fallback={<PageLoading />}>
                <ConsentFirst user={user} />
            </Suspense>
        );
    }
    if (!roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
    return <AppSidebarProvider>{children}</AppSidebarProvider>;
}
