import { cn } from "@/lib/utils";

// What a grade-history chart shows in its box when it has nothing to draw.
export function HistoryEmpty({ className, children }) {
    return (
        <p className={cn("m-0 px-5 py-12 text-center type-small text-muted-foreground", className)}>
            {children}
        </p>
    );
}
