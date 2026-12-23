// A grade's status with its dot: in the student's subjects table, on the
// parent's screens (spec/roles/parent.md §3) and in a released subject's
// summary (F27). The words carry the meaning; the colour only repeats it.
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TONES = {
    passing: { badge: "border-success/40 bg-card text-success", dot: "bg-success" },
    below: { badge: "border-transparent bg-warning-soft text-destructive", dot: "bg-destructive" },
    none: {
        badge: "border-border bg-background text-muted-foreground",
        dot: "bg-muted-foreground",
    },
};

// status: { key: "passing" | "below" | "none", label } (getGradeStatus).
export function GradeStatusBadge({ status, className }) {
    const tone = TONES[status.key];
    return (
        <Badge
            variant="outline"
            className={cn("h-auto gap-1.5 px-2.5 py-1 whitespace-normal", tone.badge, className)}
        >
            <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", tone.dot)} />
            {status.label}
        </Badge>
    );
}
