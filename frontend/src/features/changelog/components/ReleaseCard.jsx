// One version on the "What's new" page (T-JM-93): its number, date and
// one-line summary, always shown, and its changes by category under a
// disclosure, open for the newest version.
import { DisclosureTrigger } from "@/components/DisclosureTrigger";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";

// The dates are calendar days, so they are read in UTC to stay the same day
// in every time zone.
const DATE_FORMAT = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

export function ReleaseCard({ release, latest = false }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                    <h2 className="m-0 type-card-title text-foreground">
                        Version {release.version}
                    </h2>
                    {latest && <Badge>Latest</Badge>}
                </CardTitle>
                <CardDescription>
                    <time dateTime={release.date}>
                        {DATE_FORMAT.format(new Date(release.date))}
                    </time>
                </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
                <p className="m-0 type-body text-foreground">{release.summary}</p>
                <Collapsible defaultOpen={latest}>
                    <DisclosureTrigger className="-ml-2.5">What changed</DisclosureTrigger>
                    <CollapsibleContent className="mt-2 flex flex-col gap-4">
                        {release.changes.map(([category, items]) => (
                            <section key={category} className="flex flex-col gap-1.5">
                                <h3 className="m-0 type-small font-semibold text-foreground">
                                    {category}
                                </h3>
                                <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 type-body text-muted-foreground">
                                    {items.map((item) => (
                                        <li key={item}>{item}</li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                    </CollapsibleContent>
                </Collapsible>
            </CardContent>
        </Card>
    );
}
