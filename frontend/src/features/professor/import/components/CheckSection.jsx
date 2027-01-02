// One part of the import's first screen: what was found, in one line, and the
// whole list under "See all" (spec/roles/professor.md §12).
import { DisclosureTrigger } from "@/components/DisclosureTrigger";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";

// summary: the line, or several. lists: [{ title, items: [{ key, text }] }], or none.
// children: what else the professor should know or can choose.
export function CheckSection({ title, summary, lists = [], children }) {
    const hasLists = lists.length > 0;
    return (
        <section className="flex flex-col gap-1.5 border-0 border-t border-solid border-border pt-3 first:border-t-0 first:pt-0">
            <Collapsible className="flex flex-col gap-1.5">
                <div className="flex min-h-control flex-wrap items-center gap-x-3">
                    <h3 className="m-0 flex-1 type-small font-semibold text-foreground sm:w-20 sm:flex-none">
                        {title}
                    </h3>
                    {summary && (
                        <div className="order-last flex basis-full flex-col type-small text-foreground sm:order-none sm:min-w-0 sm:flex-1 sm:basis-0">
                            {[summary].flat().map((line) => (
                                <p key={line} className="m-0">
                                    {line}
                                </p>
                            ))}
                        </div>
                    )}
                    {hasLists && (
                        <DisclosureTrigger>
                            See all <span className="sr-only">{title.toLowerCase()}</span>
                        </DisclosureTrigger>
                    )}
                </div>
                {hasLists && (
                    <CollapsibleContent className="flex flex-col gap-3 rounded-lg border border-border bg-muted px-4 py-3">
                        {lists.map((list) => (
                            <div key={list.title} className="flex flex-col gap-1">
                                <h4 className="m-0 type-small font-semibold text-foreground">
                                    {list.title}
                                </h4>
                                <ul className="m-0 flex list-none flex-col gap-1 p-0 type-small wrap-anywhere text-muted-foreground">
                                    {list.items.map(({ key, text }) => (
                                        <li key={key}>{text}</li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </CollapsibleContent>
                )}
            </Collapsible>
            {children}
        </section>
    );
}
