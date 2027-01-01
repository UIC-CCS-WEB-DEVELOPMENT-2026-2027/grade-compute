// The page a student's link opens, /link (spec/roles/parent.md §2, T-JM-195).
// It keeps the code in this tab and goes on: to registration or Log In for
// someone signed out, who comes back here after logging in, and to "Link a
// student" for a parent. Leaving takes the code out of the address.
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { PageLoading } from "@/app/PageLoading";
import { homeFor } from "@/app/roles";
import { LoadError } from "@/components/LoadError";
import { useSession } from "@/hooks/useSession";
import { forgetLinkCode, keepLinkCode } from "@/lib/dom/keptLinkCode";
import { readParentLink } from "@/lib/parentLink";
import { NotFound } from "@/pages/NotFound";
import { loadSession } from "@/services/auth";

export function OpenParentLink() {
    const { hash, pathname } = useLocation();
    const navigate = useNavigate();
    const { status, user, error } = useSession();
    const role = user?.role;
    const isOther = Boolean(role) && role !== "parent";

    useEffect(() => {
        if (status !== "signedOut" && status !== "signedIn") return;
        if (isOther) {
            forgetLinkCode();
            if (hash) navigate(pathname, { replace: true });
            return;
        }
        const code = readParentLink(hash);
        if (code) keepLinkCode(code);
        if (status === "signedIn") navigate(homeFor(user), { replace: true });
        else {
            navigate("/", { replace: true, state: { from: pathname, registerAs: "parent" } });
        }
    }, [status, user, isOther, hash, pathname, navigate]);

    if (status === "error") {
        return (
            <main className="flex min-h-dvh bg-background p-6">
                <LoadError
                    className="border-0"
                    what="Your account"
                    error={error}
                    onRetry={() => loadSession({ force: true })}
                />
            </main>
        );
    }
    if (status === "signedIn" && isOther) {
        return (
            <NotFound
                title="This link is for a parent's account."
                description="Log out, then open it again."
            />
        );
    }
    return <PageLoading />;
}
