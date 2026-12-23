// Says that a page shows older data because it couldn't be read again
// (spec/api.md §6, T-JM-127). Nothing while every read works.
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStaleReads } from "@/hooks/useStaleReads";

export function StaleNotice() {
    const { isStale, retry } = useStaleReads();
    if (!isStale) return null;
    return (
        <div
            role="status"
            className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-border bg-card px-4 py-2 type-small text-foreground"
        >
            This page may be out of date.
            <Button type="button" variant="outline" size="sm" onClick={retry}>
                <RotateCcw data-icon="inline-start" aria-hidden="true" />
                Try again
            </Button>
        </div>
    );
}
