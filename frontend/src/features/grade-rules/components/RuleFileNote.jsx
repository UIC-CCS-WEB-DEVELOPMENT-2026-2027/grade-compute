// On top of a new rule made from a class record file: what it was made from and
// whether it gives the same grades (spec/roles/professor.md §12). lines: one
// paragraph each. isSure: nothing in it needs a look before saving.
import { cn } from "@/lib/utils";

export function RuleFileNote({ lines, isSure }) {
    return (
        <div
            className={cn(
                "flex flex-col gap-1.5 rounded-lg border px-4 py-3 type-small text-foreground",
                isSure ? "border-primary/20 bg-secondary" : "border-warning/35 bg-warning-soft",
            )}
        >
            {lines.map((line) => (
                <p key={line} className="m-0 wrap-anywhere">
                    {line}
                </p>
            ))}
        </div>
    );
}
