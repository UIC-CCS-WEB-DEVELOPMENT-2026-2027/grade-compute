// An official grade's status, on the parent's screens (spec/roles/parent.md §3)
// and a released subject's summary (F27), styled as the student's subjects
// table styles it.
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const VARIANTS = { passing: "secondary", below: "destructive", none: "secondary" };

// status: { key: "passing" | "below" | "none", label } (getGradeStatus).
export function GradeStatusBadge({ status, className }) {
    return (
        <Badge
            variant={VARIANTS[status.key]}
            className={cn(
                "h-auto px-3 py-1 whitespace-normal",
                status.key === "none" && "bg-muted text-muted-foreground",
                className,
            )}
        >
            {status.label}
        </Badge>
    );
}
