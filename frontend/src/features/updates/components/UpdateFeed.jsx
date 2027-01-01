// The student's Recent Updates as a list (F2a), or what stands in for it while
// it loads, when it couldn't be loaded and when there are none (F23). Each
// update opens its subject.
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { Skeleton } from "@/components/ui/skeleton";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { formatWhen } from "@/lib/format";
import { describeUpdate, getUpdateLink } from "../lib/updateText";

// read: from useUpdates. limit: how many of the newest to show. className: on
// the list only.
export function UpdateFeed({ read, limit, className }) {
    const teacher = useTeacherWord();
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
    return (
        <ul className={className}>
            {updates.map((update) => {
                const link = getUpdateLink(update);
                return (
                    <li
                        key={`${update.kind} ${update.at} ${link}`}
                        className="border-b border-border last:border-b-0"
                    >
                        <Link
                            to={link}
                            className="flex flex-col gap-0.5 rounded-lg px-3 py-2.5 type-small text-foreground no-underline outline-none hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-3 focus-visible:ring-ring"
                        >
                            <span className="wrap-anywhere">{describeUpdate(update, teacher)}</span>
                            <time dateTime={update.at} className="text-muted-foreground">
                                {formatWhen(update.at)}
                            </time>
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}
