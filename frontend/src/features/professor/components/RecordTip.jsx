import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const QUESTION = "The student asked about this score. See it on the Final grades tab.";

// A cell's text in the class record's sheet, with a tooltip when it has
// something to say: why it was refused, or that its student asked about it. A
// cell without a score still has room to point at.
export function RecordTip({ error, question = false, children }) {
    const tip = error || (question && QUESTION);
    if (!tip) return children;
    return (
        <Tooltip>
            <TooltipTrigger render={<span className="block min-h-5 truncate" />}>
                {children}
            </TooltipTrigger>
            <TooltipContent>{tip}</TooltipContent>
        </Tooltip>
    );
}
