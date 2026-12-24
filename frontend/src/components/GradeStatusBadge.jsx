// A grade's status with its dot: in the student's subjects table, on the
// parent's screens (spec/roles/parent.md §3) and in a released subject's
// summary (F27).
import { DotBadge } from "@/components/DotBadge";

// status: { key: "passing" | "below" | "none", label } (getGradeStatus).
export function GradeStatusBadge({ status, className }) {
    return (
        <DotBadge tone={status.key} className={className}>
            {status.label}
        </DotBadge>
    );
}
