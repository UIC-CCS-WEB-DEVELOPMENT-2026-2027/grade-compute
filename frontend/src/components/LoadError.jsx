// F23's "couldn't load" state: a read from the API failed. The title names
// what didn't load ("Your subjects couldn't be loaded"); the description is
// spec/api.md §4's message for the failure, and Try again reads it again.
import { RotateCcw } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { describeApiError } from "@/services/apiErrors";

const DEFAULT_DESCRIPTION = "Check your connection and try again.";

// what: the area, as the start of a sentence ("Your subjects").
// error: the failed read. onRetry: reads it again. className: layout only.
export function LoadError({ what, error, onRetry, className }) {
    const problem = describeApiError(error);
    return (
        <EmptyState
            className={className}
            title={`${what} couldn't be loaded`}
            description={problem?.message ?? DEFAULT_DESCRIPTION}
            actions={
                <Button type="button" variant="outline" onClick={onRetry}>
                    <RotateCcw data-icon="inline-start" aria-hidden="true" />
                    Try again
                </Button>
            }
        />
    );
}
