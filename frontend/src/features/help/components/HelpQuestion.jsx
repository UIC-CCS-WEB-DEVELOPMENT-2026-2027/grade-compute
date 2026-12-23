// One question of the Help page, a button that opens its answer.
import { ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function HelpQuestion({ question, answer }) {
    return (
        <Collapsible className="border-0 border-b border-solid border-border last:border-b-0">
            <CollapsibleTrigger
                render={
                    <Button
                        variant="ghost"
                        className="group/question h-auto min-h-12 w-full justify-between gap-4 rounded-lg px-2 py-3 text-left font-semibold whitespace-normal hover:bg-muted aria-expanded:bg-transparent aria-expanded:text-primary"
                    />
                }
            >
                {question}
                <ChevronDownIcon
                    aria-hidden="true"
                    className="transition-transform group-aria-expanded/question:rotate-180 motion-reduce:transition-none"
                />
            </CollapsibleTrigger>
            <CollapsibleContent>
                <p className="m-0 max-w-prose px-2 pb-4 type-body text-muted-foreground">
                    {answer}
                </p>
            </CollapsibleContent>
        </Collapsible>
    );
}
