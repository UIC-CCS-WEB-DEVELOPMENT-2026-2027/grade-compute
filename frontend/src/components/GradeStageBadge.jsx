// Whether an official grade is still being checked or is final
// (spec/roles/parent.md §4, T-JM-121), on a parent's screens and in the course
// card (F27). Nothing while the professor is entering scores.
import { LockIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getStageLabel } from "@/lib/gradeStatus";

// stage: "entering", "review" or "final" (getGradeStage).
export function GradeStageBadge({ stage }) {
    if (stage === "entering") return null;
    return (
        <Badge variant="outline" className="h-auto bg-card px-2.5 py-1">
            {stage === "final" && <LockIcon data-icon="inline-start" aria-hidden="true" />}
            {getStageLabel(stage)}
        </Badge>
    );
}
