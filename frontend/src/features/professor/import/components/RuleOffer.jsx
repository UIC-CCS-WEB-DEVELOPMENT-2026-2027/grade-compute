// What is said when the class's rule has no place for some of the file's tasks, or
// it isn't clear where they go, with Make a rule from this file
// (spec/roles/professor.md §12, T-JM-226).
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { formatList } from "@/lib/format";

// noPlace, unclear: the groups' names (describeTasks). lock: why the class's rule
// can't change, or null. making: useRuleFromImport's.
export function RuleOffer({ noPlace, unclear, lock, making }) {
    const isMissing = noPlace.length > 0;
    if (!isMissing && !unclear.length) return null;
    return (
        <div className="flex flex-col items-start gap-2">
            <p className="m-0 type-small wrap-anywhere text-highlight-text">
                {isMissing
                    ? `Your class's rule has no place for ${formatList(noPlace)}, so ${noPlace.length === 1 ? "it isn't" : "they aren't"} imported.`
                    : `It isn't clear where ${formatList(unclear)} ${unclear.length === 1 ? "goes" : "go"} in your class's rule. You can choose that with the conflicts.`}
            </p>
            {lock ? (
                <p className="m-0 type-small text-muted-foreground">{lock}</p>
            ) : (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={making.work}
                    disabled={making.isWorking}
                >
                    {making.isWorking && <Spinner data-icon="inline-start" aria-hidden="true" />}
                    Make a rule from this file
                </Button>
            )}
            <p role="alert" className="m-0 type-small text-destructive empty:hidden">
                {making.error}
            </p>
        </div>
    );
}
