// "Parents and guardians" in Settings, Account, for students
// (spec/roles/parent.md §2; F14): the student's guardian details, a parent
// link code, and their parents' links and requests.
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { GuardianDetails } from "@/features/settings/components/GuardianDetails";
import { ParentLinkCode } from "@/features/settings/components/ParentLinkCode";
import { ParentLinks } from "@/features/settings/components/ParentLinks";

export function GuardiansSection() {
    return (
        <Card className="gap-0" role="region" aria-labelledby="guardians-title">
            <CardContent className="flex flex-col gap-6">
                <div>
                    <h3
                        id="guardians-title"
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
