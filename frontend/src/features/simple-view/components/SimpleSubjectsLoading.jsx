// The shape of Simple view's subject cards while they load (F23).
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";

export function SimpleSubjectsLoading({ isSlow }) {
    return (
        <div aria-busy="true" className="flex flex-col gap-4">
            <span role="status" className="sr-only">
                Loading your subjects…
            </span>
            <ServerStartingNotice show={isSlow} className="m-0 empty:-mt-4" />
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
        </div>
    );
}
