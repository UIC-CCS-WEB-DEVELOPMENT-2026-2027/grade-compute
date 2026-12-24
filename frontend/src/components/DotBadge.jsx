// A status in a pill with its dot: a grade's status, attendance. The words
// carry the meaning; the colour only repeats it.
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TONES = {
    passing: { badge: "border-success/40 bg-card text-success", dot: "bg-success" },
    warning: {
        badge: "border-transparent bg-highlight-soft text-highlight-text",
        dot: "bg-highlight-strong",
    },
    below: { badge: "border-transparent bg-warning-soft text-destructive", dot: "bg-destructive" },
    none: {
        badge: "border-border bg-background text-muted-foreground",
        dot: "bg-muted-foreground",
    },
};

// tone: "passing" | "warning" | "below" | "none".
export function DotBadge({ tone, className, children }) {
    const { badge, dot } = TONES[tone];
    return (
        <Badge
            variant="outline"
            className={cn("h-auto gap-1.5 px-2.5 py-1 whitespace-normal", badge, className)}
        >
            <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", dot)} />
            {children}
        </Badge>
    );
}
