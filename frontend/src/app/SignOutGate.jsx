// Between the router and every page (T-JM-166, F13):
// - while the user is being logged out, and when that failed, no page shows, so
//   the account's data is gone at once and nobody signs in on top of it.
// - when the API refused a save because another account is signed in on this
//   browser, the page is that account's and a dialog says what happened.
import { useSyncExternalStore } from "react";
import { RotateCcwIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ACCOUNT_CHANGED } from "@/services/apiErrors";
import { dismissRefusal, getSession, signOut, subscribeSession } from "@/services/auth";

function SigningOut({ session }) {
    const navigate = useNavigate();
    const failed = session.status === "signOutFailed";
    return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background p-6 text-center">
            {failed ? (
                <>
                    <h1 className="m-0 type-page-title text-foreground">
                        Log out didn&apos;t finish
                    </h1>
                    <p role="alert" className="m-0 max-w-md type-body text-foreground">
                        You may still be signed in on this device. Try again before you leave it.
                    </p>
                    <Button
                        type="button"
                        onClick={async () => {
                            if (await signOut()) navigate("/");
                        }}
                    >
                        <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                        Try again
                    </Button>
                </>
            ) : (
                <>
                    <p role="status" className="m-0 type-body text-foreground">
                        Logging you out…
                    </p>
                    <ServerStartingNotice show={session.isSlow} className="m-0" />
                </>
            )}
        </main>
    );
}

export function SignOutGate({ children }) {
    // Read without asking the API who is signed in: the sign-in page doesn't.
    const session = useSyncExternalStore(subscribeSession, getSession);
    if (session.status === "signingOut" || session.status === "signOutFailed") {
        return <SigningOut session={session} />;
    }
    return (
        <>
            {children}
            <AlertDialog
                open={Boolean(session.wasRefused)}
                onOpenChange={(open) => !open && dismissRefusal()}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>You&apos;re in another account now</AlertDialogTitle>
                        <AlertDialogDescription>{ACCOUNT_CHANGED}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogAction onClick={dismissRefusal}>OK</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
