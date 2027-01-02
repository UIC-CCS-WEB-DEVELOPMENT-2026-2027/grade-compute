// The file's sheets and the term each one goes to, which the professor can
// change (spec/roles/professor.md §12).
import { useId } from "react";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { describeUnsure } from "@/features/class-file/lib/describeUnsure";
import { CheckSection } from "@/features/professor/import/components/CheckSection";
import { NO_TERM } from "@/features/professor/import/lib/matchTerms";
import { formatList } from "@/lib/format";

function getNote({ state, term, tasks, part }, reviewTerms) {
    if (state === "finalized") return "Finalized, so it isn't imported.";
    if (state === "doubtful") return "It may not be a class record, so it's left out.";
    if (state === "skipped") return "";
    const isReady = state === "ready";
    return [
        !isReady && "Choose the term this sheet is for.",
        describeUnsure(part.unsure),
        isReady && !tasks.some(({ hasScores }) => hasScores) && "It has no scores yet.",
        isReady &&
            reviewTerms.includes(term) &&
            "Students see each change to a score they already had.",
    ]
        .filter(Boolean)
        .join(" ");
}

const isOut = ({ state }) => state === "skipped" || state === "doubtful";

// parts and unused: matchFile's. terms: the class's. reviewTerms: the keys of the
// ones under review. onChange(part id, term key or NO_TERM).
export function ImportSheets({ parts, unused, terms, closedTerms, reviewTerms, onChange }) {
    const id = useId();
    return (
        <CheckSection title="Sheets">
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {parts.map((part, index) => {
                    const note = getNote(part, reviewTerms);
                    const isTaken = (term) =>
                        parts.some((other) => other !== part && other.term === term);
                    return (
                        <li
                            key={part.id}
                            className="grid gap-x-4 gap-y-1 rounded-lg border border-border bg-muted px-4 py-2 sm:grid-cols-2 sm:items-center"
                        >
                            <Label
                                htmlFor={`${id}-${index}`}
                                className="min-w-0 wrap-anywhere text-foreground"
                            >
                                {part.name}
                            </Label>
                            <NativeSelect
                                id={`${id}-${index}`}
                                value={isOut(part) ? NO_TERM : (part.term ?? "")}
                                aria-describedby={note ? `${id}-${index}-note` : undefined}
                                aria-invalid={part.state === "unclear"}
                                onChange={(event) => onChange(part.id, event.target.value)}
                                className="w-full bg-card"
                            >
                                {part.state === "unclear" && (
                                    <NativeSelectOption value="" disabled>
                                        Choose a term
                                    </NativeSelectOption>
                                )}
                                {terms.map(({ key, label }) => (
                                    <NativeSelectOption
                                        key={key}
                                        value={key}
                                        disabled={
                                            key !== part.term &&
                                            (closedTerms.includes(key) || isTaken(key))
                                        }
                                    >
                                        {closedTerms.includes(key) ? `${label} (finalized)` : label}
                                    </NativeSelectOption>
                                ))}
                                <NativeSelectOption value={NO_TERM}>
                                    Don&apos;t import
                                </NativeSelectOption>
                            </NativeSelect>
                            {note && (
                                <p
                                    id={`${id}-${index}-note`}
                                    className="m-0 type-small text-muted-foreground sm:col-span-2"
                                >
                                    {note}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>
            {unused.length > 0 && (
                <p className="m-0 type-small wrap-anywhere text-muted-foreground">
                    Not used: {formatList(unused)}.
                </p>
            )}
        </CheckSection>
    );
}
