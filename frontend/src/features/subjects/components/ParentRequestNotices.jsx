// The parents' requests that wait for the student (F4, T-JM-195), above their
// subjects on the Dashboard and My Subjects in both views, each until it is
// answered. Review opens them in Settings, where the student allows or declines.
// With none, or when they can't be read, nothing shows: Settings lists them too.
import { Link } from "react-router-dom";
import { UsersIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useApiData } from "@/hooks/useApiData";
import { describeParentRequest } from "@/lib/parentLink";
import { cn } from "@/lib/utils";
import { fetchParentLinks } from "@/services/profile";

// className: the space around the notices.
export function ParentRequestNotices({ className }) {
    const { data } = useApiData(["parent-links"], (signal) => fetchParentLinks({ signal }));
    const requests = (data ?? []).filter((link) => link.status === "waiting_for_student");
    if (requests.length === 0) return null;
    return (
        <ul
            aria-label="Parents' requests"
            className={cn("m-0 flex list-none flex-col gap-4 p-0", className)}
        >
            {requests.map((request) => (
                <li
                    key={request.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-highlight-strong bg-highlight-soft p-5"
                >
                    <span className="flex min-w-0 flex-1 basis-64 items-center gap-4">
                        <span
                            aria-hidden="true"
                            className="grid size-10 shrink-0 place-items-center rounded-lg bg-highlight text-highlight-text"
                        >
                            <UsersIcon className="size-5" />
                        </span>
                        <span className="min-w-0 type-body font-semibold wrap-anywhere text-foreground">
                            {describeParentRequest(request)}
                        </span>
                    </span>
                    <Link
                        to="/settings?section=parents"
                        aria-label={`Review ${request.parent.name}'s request`}
                        className={cn(buttonVariants(), "no-underline")}
                    >
                        Review
                    </Link>
                </li>
            ))}
        </ul>
    );
}
