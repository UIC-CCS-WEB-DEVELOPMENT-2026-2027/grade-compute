// The class record's status bar (spec/roles/professor.md §11, T-JM-96), below
// the sheet: the sheet tabs at the bottom, like Google Sheets and Excel, the
// chosen cell's message or the record's last one, and with more than one
// score selected their Count, Sum and Average.
import { cn } from "@/lib/utils";

// tabs: the sheet tabs (a TabsList). message: what to say. stats: { count,
// sum, average } or null.
export function RecordStatusBar({ tabs, message, stats }) {
    return (
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-1">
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
            {stats && (
                <p className="m-0 hidden type-small whitespace-nowrap text-muted-foreground sm:block">
                    Count {stats.count} · Sum {stats.sum} · Average {stats.average}
                </p>
            )}
        </div>
    );
}
