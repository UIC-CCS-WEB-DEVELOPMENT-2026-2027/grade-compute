// The student's Recent Updates as a list (F2a), or what stands in for it while
// it loads, when it couldn't be loaded and when there are none (F23).
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { Skeleton } from "@/components/ui/skeleton";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { useGoalSubjects } from "../hooks/useGoalSubjects";
import { getNewestFinals } from "../lib/goalUpdate";
import { getUpdateLink } from "../lib/updateText";
import { UpdateRow } from "./UpdateRow";

// read: from useUpdates. limit: how many of the newest to show. className: on
// the list only.
export function UpdateFeed({ read, limit, className }) {
    const teacher = useTeacherWord();
    const subjects = useGoalSubjects(read.data?.updates);
    if (read.isLoading) {
        return (
            <div className="flex flex-col gap-2 py-2">
                <span role="status" className="sr-only">
                    Loading your updates…
                </span>
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-4 w-3/5" />
            </div>
        );
    }
    if (!read.data) {
        return <LoadError what="Your updates" error={read.error} onRetry={read.reload} />;
    }
    const updates = read.data.updates.slice(0, limit);
    if (updates.length === 0) {
        return (
            <EmptyState
                title="No updates yet"
                description={`New scores and final grades from your ${teacher}s show here.`}
            />
        );
    }
    const newestFinals = getNewestFinals(read.data.updates);
    return (
        <ul className={className}>
            {updates.map((update) => (
                <UpdateRow
                    key={`${update.kind} ${update.at} ${getUpdateLink(update)}`}
                    update={update}
                    teacher={teacher}
                    enrolment={subjects?.find(({ id }) => id === update.enrolmentId)}
                    newestFinal={newestFinals.get(update.enrolmentId)}
                />
            ))}
        </ul>
    );
}
