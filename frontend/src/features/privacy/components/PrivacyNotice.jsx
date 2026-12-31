// The Privacy Notice's parts (F31, T-JM-128), under a title of the page's own. A
// part's heading starts its paragraph, as the notice is written.
import { NOTICE } from "@/features/privacy/lib/notice";
import { NoticeText } from "./NoticeText";

// headingAs: the parts' heading level, one below what is above them.
export function PrivacyNotice({ headingAs: Heading = "h2" }) {
    return (
        <div className="flex flex-col gap-5 type-body text-foreground">
            <p className="m-0 type-small text-muted-foreground">
                <NoticeText>{NOTICE.updated}</NoticeText>
            </p>
            {NOTICE.sections.map(({ heading, text, list }) =>
                list ? (
                    <div key={heading} className="flex flex-col gap-2">
                        <Heading className="m-0 type-body font-semibold text-foreground">
                            {heading}
                        </Heading>
                        <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">
                            {list.map((item) => (
                                <li key={item}>
                                    <NoticeText>{item}</NoticeText>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : (
                    <div key={heading}>
                        <Heading className="m-0 inline type-body font-semibold text-foreground">
                            {heading}
                        </Heading>{" "}
                        <p className="m-0 inline">
                            <NoticeText>{text}</NoticeText>
                        </p>
                    </div>
                ),
            )}
        </div>
    );
}
