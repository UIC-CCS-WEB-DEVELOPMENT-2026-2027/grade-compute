// The legend under a grade-history chart: each item with a small mark drawn like the line or dot it explains.
import { cn } from "@/lib/utils";

// items: [{ mark, text }]. mark: the classes that draw the mark.
export function HistoryLegend({ items }) {
    return (
        <p className="m-0 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border px-4 py-3 type-caption font-normal text-muted-foreground">
            {items.map(({ mark, text }) => (
                <span key={text} className="inline-flex items-center gap-1.5">
                    <i className={cn("inline-block", mark)} aria-hidden="true" /> {text}
                </span>
            ))}
        </p>
    );
}
