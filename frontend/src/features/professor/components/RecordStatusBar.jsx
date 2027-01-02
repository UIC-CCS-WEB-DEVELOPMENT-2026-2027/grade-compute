// The class record's status bar (spec/roles/professor.md §11, T-JM-96), below
// the sheet: the sheet tabs at the bottom, like Google Sheets and Excel, the
// chosen cell's message or the record's last one, with more than one score
// selected their Count, Sum and Average, a button for each finalized term with
// unsaved changes that removes them (§15, T-JM-211), and while a saved score is
// changed the reason for it (§5, T-JM-201).
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// tabs: the sheet tabs (a TabsList). message: what to say. stats: { count,
// sum, average } or null. reason: { id, value, onChange } or null. blocked: the
// terms whose changes can't be saved, as { key, label }; onDiscardTerm(term).
export function RecordStatusBar({ tabs, message, stats, reason, blocked, onDiscardTerm }) {
    return (
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
            <div className="min-w-0 max-w-full overflow-x-auto">{tabs}</div>
            <p
                role="status"
                aria-label="Sheet message"
                className={cn(
                    "m-0 min-w-0 flex-1 type-small text-muted-foreground",
                    // Without room beside the tabs, a message takes its own line.
                    message && "basis-60",
                )}
            >
                {message}
            </p>
            {blocked.map((term) => (
                <Button
                    key={term.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onDiscardTerm(term)}
                >
                    Discard {term.label} changes
                </Button>
            ))}
            {stats && (
                <p className="m-0 hidden type-small whitespace-nowrap text-muted-foreground sm:block">
                    Count {stats.count} · Sum {stats.sum} · Average {stats.average}
                </p>
            )}
            {reason && (
                <div className="basis-full sm:w-64 sm:basis-auto">
                    <Input
                        id={reason.id}
                        maxLength={200}
                        placeholder="Reason (optional)"
                        aria-label="Reason for changing saved scores (optional)"
                        aria-describedby={`${reason.id}-help`}
                        title="Your students see it with each change to a score they already had."
                        className="h-control-sm rounded-md"
                        value={reason.value}
                        onChange={(event) => reason.onChange(event.target.value)}
                    />
                    <p id={`${reason.id}-help`} className="sr-only">
                        Your students see it with each change to a score they already had.
                    </p>
                </div>
            )}
        </div>
    );
}
