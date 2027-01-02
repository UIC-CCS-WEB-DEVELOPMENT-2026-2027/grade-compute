// "Parents and guardians" in Settings, Account, for students
// (spec/roles/parent.md §2; F14): the student's guardian details, a link for a
// parent, and their parents' links and requests.
import { useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { GuardianDetails } from "@/features/settings/components/GuardianDetails";
import { ParentLinkCode } from "@/features/settings/components/ParentLinkCode";
import { ParentLinks } from "@/features/settings/components/ParentLinks";

// opensHere: the page was opened for this section, so go to it.
export function GuardiansSection({ opensHere = false }) {
    const titleRef = useRef(null);
    useEffect(() => {
        if (!opensHere) return;
        // After RouteChangeFocus, which takes a new page to its top.
        const timer = window.setTimeout(() => {
            titleRef.current?.scrollIntoView({ block: "start" });
            titleRef.current?.focus({ preventScroll: true });
        });
        return () => window.clearTimeout(timer);
    }, [opensHere]);
    return (
        <Card className="gap-0" role="region" aria-labelledby="guardians-title">
            <CardContent className="flex flex-col gap-6">
                <div>
                    <h3
                        ref={titleRef}
                        id="guardians-title"
                        tabIndex={-1}
                        className="m-0 mb-1 type-section-title text-foreground"
                    >
                        Parents and guardians
                    </h3>
                    <p className="m-0 type-small text-muted-foreground">
                        A parent sees your official grades only after you agree. Your own scores,
                        targets and sandbox plans stay private.
                    </p>
                </div>
                <ParentLinks />
                <Separator />
                <ParentLinkCode />
                <Separator />
                <GuardianDetails />
            </CardContent>
        </Card>
    );
}
