// The "Not found" page (F24, T-JM-21): an address that matches no screen.
// Like the error screen (F22) it has no sidebar, so it works signed in or
// not, and offers one way back: the signed-in user's landing page (T-JM-62),
// the login page otherwise. With the back end, the API's 404 for a record
// uses it too, with its own title and description (spec/api.md §4).
import { Link } from "react-router-dom";
import { homeFor } from "@/app/roles";
import { EmptyState } from "@/components/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";

// The way back to each role's landing page.
const BACK = {
    student: "Go to the Dashboard",
    professor: "Go to Classes",
    admin: "Go to the Overview",
    parent: "Go to Students",
};

export function NotFound({
    title = "This page doesn't exist",
    description = "The link may be wrong, or the page has moved.",
}) {
    const session = useSession();
    const user = session.status === "signedIn" ? session.user : null;
    const back = BACK[user?.role];

    return (
        <main className="flex min-h-dvh bg-background p-6">
            {/* A whole page, like the error screen: no border around it. */}
            <EmptyState
                className="border-0"
                title={<h1 className="m-0 type-page-title text-foreground">{title}</h1>}
                description={description}
                actions={
                    <Link
                        to={back ? homeFor(user) : "/"}
                        className={cn(buttonVariants(), "no-underline")}
                    >
                        {back ?? "Go to the login page"}
                    </Link>
                }
            />
        </main>
    );
}
