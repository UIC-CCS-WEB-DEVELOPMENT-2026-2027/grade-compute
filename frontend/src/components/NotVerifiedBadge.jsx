// "Not verified" beside a professor who hasn't typed the school's professor
// code (F3, T-JM-171).
import { Badge } from "@/components/ui/badge";

export function NotVerifiedBadge() {
    return (
        <Badge
            variant="outline"
            className="h-auto border-highlight-strong bg-card px-2.5 py-1 text-highlight-text"
        >
            Not verified
        </Badge>
    );
}
