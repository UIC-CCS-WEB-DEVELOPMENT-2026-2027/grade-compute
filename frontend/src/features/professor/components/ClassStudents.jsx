// A class's Students tab below its class code (spec/roles/professor.md §3,
// T-JM-66): add a student by email, the roster, and the class's missing tasks.
// The roster is read again after any change. A finalized class's roster can
// only be read (§15, T-JM-120).
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { AddStudentForm } from "@/features/professor/components/AddStudentForm";
import { MissingTasksCard } from "@/features/professor/components/MissingTasksCard";
import { RosterList } from "@/features/professor/components/RosterList";
import { isFinalized } from "@/features/professor/lib/gradeStatus";
import { useApiData } from "@/hooks/useApiData";
import { fetchRoster } from "@/services/classes";

// schoolClass: the class, with its rule. joinCode: the class code's card, shown
// beside the form.
export function ClassStudents({ schoolClass, joinCode }) {
    const read = useApiData(["roster", schoolClass.id], (signal) =>
        fetchRoster(schoolClass.id, { signal }),
    );
    const roster = read.data;

    let list;
    if (read.error && !roster) {
        list = <LoadError what="The students" error={read.error} onRetry={read.reload} />;
    } else if (!roster) {
        list = (
            <div className="flex flex-col gap-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the students…
                </span>
                <ServerStartingNotice show={read.isSlow} />
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-28 w-full" />
            </div>
        );
    } else if (roster.length === 0) {
        list = (
            <EmptyState
                title="No students yet"
                description={
                    isFinalized(schoolClass)
                        ? "This class was finalized without students."
                        : "Students show here once they join with the class code, or once you add them by email."
                }
            />
        );
    } else {
        list = (
            <>
                <RosterList roster={roster} schoolClass={schoolClass} onRemoved={read.reload} />
                <MissingTasksCard roster={roster} rule={schoolClass.rule} />
            </>
        );
    }

    return (
        <div className="flex flex-col gap-6">
            <div className="grid gap-6 xl:grid-cols-2">
                {joinCode}
                {!isFinalized(schoolClass) && (
                    <AddStudentForm classId={schoolClass.id} onAdded={read.reload} />
                )}
            </div>
            {list}
        </div>
    );
}
