// Says why a finalized class has no forms, with the way to the tab that
// reopens it (spec/roles/professor.md §15, T-JM-120).
import { LockIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CLOSED_MESSAGE } from "@/features/professor/lib/gradeStatus";

// onOpenGrades(): opens the Final grades tab.
export function FinalizedNotice({ onOpenGrades }) {
    return (
        <Alert role="note" className="p-4">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-start gap-2">
                    <LockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    {CLOSED_MESSAGE}
                </span>
                <Button type="button" variant="outline" onClick={onOpenGrades}>
                    Open Final grades
                </Button>
            </AlertDescription>
        </Alert>
    );
}
