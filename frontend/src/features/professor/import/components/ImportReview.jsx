// The import's last screen after its conflicts: what was chosen, which can still
// be changed, and the grades again (spec/roles/professor.md §12).
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { GradeCheck } from "@/features/professor/import/components/GradeCheck";
import { describeAnswered, describeChoices } from "@/features/professor/import/lib/conflicts";

// imported: useClassImport's, with no conflict waiting.
export function ImportReview({ imported }) {
    const { match, grades, classData, reopen } = imported;
    const heading = useRef(null);
    useEffect(() => {
        heading.current.focus();
    }, []);
    return (
        <div className="flex flex-col gap-3">
            <h3
                ref={heading}
                tabIndex={-1}
                className="m-0 type-body font-semibold text-foreground outline-none"
            >
                {describeChoices(match.conflicts) || "No conflicts are left."}
            </h3>
            <GradeCheck grades={grades} terms={classData.terms} />
            {match.conflicts.length > 0 && (
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0 type-small">
                    {match.conflicts.map((conflict) => {
                        const { title, text } = describeAnswered(conflict, conflict.answer);
                        return (
                            <li
                                key={conflict.id}
                                className="flex items-center justify-between gap-x-4 rounded-lg border border-border bg-muted px-4 py-1"
                            >
                                <span className="flex min-w-0 flex-col wrap-anywhere">
                                    <span className="text-foreground">{title}</span>
                                    <span className="text-muted-foreground">{text}</span>
                                </span>
                                <Button
                                    variant="link"
                                    className="shrink-0 px-0"
                                    aria-label={`Change: ${title}`}
                                    onClick={() => reopen(conflict.id)}
                                >
                                    Change
                                </Button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
