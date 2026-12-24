// Why my goal wasn't saved (F29), with Try again: under the answer, and on the
// question when the student has gone to another term meanwhile.
import { RotateCcwIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

// error: the reason. onRetry(): saves it again. isSaving: it's on its way.
export function GoalNotSaved({ error, onRetry, isSaving }) {
    return (
        <Alert variant="destructive" className="p-4">
            <AlertDescription className="flex flex-wrap items-center gap-3">
                <span>
                    <strong className="font-semibold">Your goal wasn&apos;t saved.</strong> {error}
                </span>
                <Button
                    variant="outline"
                    onClick={onRetry}
                    disabled={isSaving}
                    className="text-foreground"
                >
                    <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                    Try again
                </Button>
            </AlertDescription>
        </Alert>
    );
}
