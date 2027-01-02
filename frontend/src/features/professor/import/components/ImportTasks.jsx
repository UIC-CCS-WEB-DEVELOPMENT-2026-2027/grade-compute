// The file's tasks beside the class's: already there, new, renamed, without a
// place in the rule, and the ones with no scores yet, which are added only when
// the professor ticks them (spec/roles/professor.md §12).
import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { CheckSection } from "@/features/professor/import/components/CheckSection";
import { describeTasks } from "@/features/professor/import/lib/describeMatch";
import { formatList } from "@/lib/format";

// match: matchFile's. added: the ids of the ticked ones. countsEmpty: the class's
// rule counts an empty task as 0. onAdd(ids, isAdded).
export function ImportTasks({ match, added, countsEmpty, onAdd }) {
    const id = useId();
    const { summary, lists, noPlace, empty } = describeTasks(match, added);
    const ids = empty.map((task) => task.id);
    const isAll = ids.every((each) => added.includes(each));
    return (
        <CheckSection title="Tasks" summary={summary} lists={lists}>
            {noPlace.length > 0 && (
                <p className="m-0 type-small wrap-anywhere text-highlight-text">
                    Your class&apos;s rule has no place for {formatList(noPlace)}, so{" "}
                    {noPlace.length === 1 ? "it isn't" : "they aren't"} imported.
                </p>
            )}
            {empty.length > 0 && (
                <fieldset className="m-0 flex min-w-0 flex-col gap-1 rounded-lg border border-border bg-muted px-4 py-2">
                    <legend className="sr-only">Tasks with no scores yet</legend>
                    <p id={`${id}-empty`} className="m-0 type-small text-foreground">
                        {empty.length === 1
                            ? "1 task has no scores yet. Tick it to add it too."
                            : `${empty.length} tasks have no scores yet. Tick the ones to add too.`}
                        {countsEmpty &&
                            " Tasks with no score count as 0, so adding these lowers every student's grade until they have scores."}
                    </p>
                    <div className="flex flex-wrap gap-x-5">
                        {empty.length > 1 && (
                            <Label className="min-h-control cursor-pointer">
                                <Checkbox
                                    checked={isAll}
                                    onCheckedChange={(isAdded) => onAdd(ids, isAdded)}
                                />
                                All {empty.length}
                            </Label>
                        )}
                        {empty.map((task) => (
                            <Label
                                key={task.id}
                                className="min-h-control min-w-0 cursor-pointer font-normal wrap-anywhere"
                            >
                                <Checkbox
                                    checked={added.includes(task.id)}
                                    onCheckedChange={(isAdded) => onAdd([task.id], isAdded)}
                                />
                                {task.name}
                            </Label>
                        ))}
                    </div>
                </fieldset>
            )}
        </CheckSection>
    );
}
