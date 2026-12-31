// The foot of a consent form (F31, T-JM-128): what went wrong, a slow server, and the
// button, which can't be pressed twice.
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

// save: a useApiAction. error: shown above the button. label, pendingLabel: the
// button's words. children: more buttons.
export function SubmitRow({ save, error, label, pendingLabel, children }) {
    return (
        <>
            <ServerStartingNotice show={save.isSlow} className="m-0 empty:-mt-4" />
            {error && (
                <Alert variant="destructive">
                    <AlertDescription className="text-destructive">{error}</AlertDescription>
                </Alert>
            )}
            <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={save.pending}>
                    {save.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    {save.pending ? pendingLabel : label}
                </Button>
                {children}
            </div>
        </>
    );
}
