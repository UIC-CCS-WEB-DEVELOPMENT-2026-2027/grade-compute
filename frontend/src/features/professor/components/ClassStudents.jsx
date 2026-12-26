// A class's Students tab below its class code (spec/roles/professor.md §3,
// T-JM-66): invite students by email and the invitations still waiting
// (T-JM-161), the roster, the class's missing tasks, and the students no longer
// in the class. The roster is read again after any change. A finalized class's roster can
// only be read (§15, T-JM-120).
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { FormerStudents } from "@/features/professor/components/FormerStudents";
import { InviteStudentsCard } from "@/features/professor/components/InviteStudentsCard";
import { MissingTasksCard } from "@/features/professor/components/MissingTasksCard";
import { RosterList } from "@/features/professor/components/RosterList";
import { WaitingInvitations } from "@/features/professor/components/WaitingInvitations";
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
    const isOpen = !isFinalized(schoolClass);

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
                    isOpen
                        ? "Students show here once they join with the class code or accept your invitation."
                        : "This class was finalized without students."
                }
            />
        );
    } else {
        list = (
            <>
                <RosterList roster={roster} schoolClass={schoolClass} onRemoved={read.reload} />
                <MissingTasksCard roster={roster} schoolClass={schoolClass} />
            </>
        );
    }

    return (
        <div className="flex flex-col gap-6">
            <div className="grid gap-6 xl:grid-cols-2">
                {joinCode}
                {isOpen && <InviteStudentsCard classId={schoolClass.id} />}
            </div>
            {isOpen && <WaitingInvitations classId={schoolClass.id} />}
            {list}
            <FormerStudents schoolClass={schoolClass} />
        </div>
    );
}
