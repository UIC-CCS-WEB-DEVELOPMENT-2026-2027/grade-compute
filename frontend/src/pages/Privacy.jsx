// The Privacy Notice (F31, T-JM-128), open to everyone, signed in or not, so it has
// no sidebar: like "What's new", its one way back is the signed-in user's landing
// page, or the login page.
import { Link } from "react-router-dom";
import { homeFor } from "@/app/roles";
import { PageHeading } from "@/components/layout/PageHeading";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PrivacyNotice } from "@/features/privacy/components/PrivacyNotice";
import { NOTICE } from "@/features/privacy/lib/notice";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";

export function Privacy() {
    const session = useSession();
    const user = session.status === "signedIn" ? session.user : null;

    return (
        <main className="min-h-dvh bg-background px-4 py-6 md:px-8 md:py-8">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
                <PageHeading
                    title={NOTICE.title}
                    actions={
                        <Link
                            to={homeFor(user)}
                            className={cn(buttonVariants({ variant: "outline" }), "no-underline")}
                        >
                            {user ? "Back to CompUGrade" : "Go to the login page"}
                        </Link>
                    }
                />
                <Card>
                    <CardContent>
                        <PrivacyNotice />
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
