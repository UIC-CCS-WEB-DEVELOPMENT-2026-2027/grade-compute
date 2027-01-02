// The highest possible score of each task whose column doesn't say it, in "Show
// where things are": one number each, or one for all
// (spec/roles/professor.md §12).
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { columnName } from "@/lib/spreadsheet/cells";

const USUAL_ITEMS = "100";

// tasks: the ones to ask for. items: { [column]: text }. onChange(items) with the
// ones that changed. label: the question.
export function SheetItems({ tasks, items, onChange, label }) {
    const id = useId();
    return (
        <div
            role="group"
            aria-label={label}
            className="flex min-h-0 flex-1 flex-col items-start gap-3 overflow-y-auto"
        >
            <Button
                variant="outline"
                onClick={() =>
                    onChange(Object.fromEntries(tasks.map(({ column }) => [column, USUAL_ITEMS])))
                }
            >
                Use {USUAL_ITEMS} for every task
            </Button>
            <ul className="m-0 grid w-full list-none gap-2 p-1 sm:grid-cols-2 lg:grid-cols-3">
                {tasks.map(({ column, title }, index) => (
                    <li
                        key={column}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-2"
                    >
                        <Label
                            htmlFor={`${id}-${column}`}
                            className="min-w-0 flex-col items-start gap-1 wrap-anywhere"
                        >
                            {title || `Task ${index + 1}`}
                            <span className="font-normal text-muted-foreground">
                                Column {columnName(column)}
                            </span>
                        </Label>
                        <Input
                            id={`${id}-${column}`}
                            inputMode="decimal"
                            autoComplete="off"
                            data-first={index === 0 || undefined}
                            value={items[column] ?? ""}
                            onChange={(event) => onChange({ [column]: event.target.value })}
                            className="w-20 shrink-0"
                        />
                    </li>
                ))}
            </ul>
        </div>
    );
}
