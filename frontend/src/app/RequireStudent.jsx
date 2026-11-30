// Route guard: shows the page only when a student is signed in, otherwise
// sends the visitor to the login page, which brings them back to the same
// path and query after signing in (spec/api.md §4). Used for every student
// route in App.jsx. While the API is asked who is signed in, the page's
// shape shows as a skeleton. Signed-in pages share the sidebar state through
// AppSidebarProvider.
import { Navigate, useLocation } from "react-router-dom";
import { AppSidebarProvider } from "@/components/layout/AppSidebarProvider";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/hooks/useSession";
import { loadSession } from "@/services/auth";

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

export function RequireStudent({ children }) {
    const location = useLocation();
    const session = useSession();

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
    if (session.user?.role !== "student") {
        return (
            <Navigate to="/" replace state={{ from: `${location.pathname}${location.search}` }} />
        );
    }
    return <AppSidebarProvider>{children}</AppSidebarProvider>;
}
