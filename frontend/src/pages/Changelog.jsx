// The "What's new" page (T-JM-93): every version of CompUGrade, newest first,
// in words for the people who use it (CHANGELOG.md has the same versions for
// developers). It is public, so it works signed in or not, and like the
// "Not found" page it has no sidebar; its one way back is the signed-in user's
// landing page, or the login page.
import { Link } from "react-router-dom";
import { homeFor } from "@/app/roles";
import { PageHeading } from "@/components/layout/PageHeading";
import { buttonVariants } from "@/components/ui/button";
import { ReleaseCard } from "@/features/changelog/components/ReleaseCard";
import { RELEASES } from "@/features/changelog/releases";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";

export function Changelog() {
    const session = useSession();
    const user = session.status === "signedIn" ? session.user : null;

    return (
        <main className="min-h-dvh bg-background px-4 py-6 md:px-8 md:py-8">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
                <PageHeading
                    eyebrow="WHAT'S NEW"
                    title="What's new in CompUGrade"
                    description="Every version, newest first."
                    actions={
                        <Link
                            to={homeFor(user)}
                            className={cn(buttonVariants({ variant: "outline" }), "no-underline")}
                        >
                            {user ? "Back to CompUGrade" : "Go to the login page"}
                        </Link>
                    }
                />
                <ol className="m-0 flex list-none flex-col gap-4 p-0" aria-label="Versions">
                    {RELEASES.map((release, index) => (
                        <li key={release.version}>
                            <ReleaseCard release={release} latest={index === 0} />
                        </li>
                    ))}
                </ol>
            </div>
        </main>
    );
}
