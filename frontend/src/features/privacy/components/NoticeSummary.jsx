// The Privacy Notice where someone agrees to it (F31, T-JM-128): its five short
// lines, and the whole notice to open under them.
import { useId } from "react";
import { DisclosureTrigger } from "@/components/DisclosureTrigger";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { NOTICE } from "@/features/privacy/lib/notice";
import { NoticeText } from "./NoticeText";
import { PrivacyNotice } from "./PrivacyNotice";

const [IN_SHORT] = NOTICE.sections;

// headingAs: the level of its own heading; the notice's parts have the same.
export function NoticeSummary({ headingAs: Heading = "h2" }) {
    const id = useId();
    return (
        <section aria-labelledby={id} className="flex flex-col gap-2">
            <Heading id={id} className="m-0 type-body font-semibold text-foreground">
                {IN_SHORT.heading}
            </Heading>
            <ul
                aria-labelledby={id}
                className="m-0 flex list-disc flex-col gap-1.5 pl-5 type-body text-foreground"
            >
                {IN_SHORT.list.map((item) => (
                    <li key={item}>
                        <NoticeText>{item}</NoticeText>
                    </li>
                ))}
            </ul>
            <Collapsible>
                <DisclosureTrigger className="-ml-2.5 h-auto min-h-control max-w-full shrink text-left whitespace-normal">
                    Read the whole Privacy Notice
                </DisclosureTrigger>
                <CollapsibleContent className="mt-2 rounded-lg border border-border p-4">
                    <PrivacyNotice headingAs={Heading} />
                </CollapsibleContent>
            </Collapsible>
        </section>
    );
}
