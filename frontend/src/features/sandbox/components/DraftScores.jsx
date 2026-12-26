// Step 3 of the sandbox: a draft score for each task already added. Official
// scores are locked; drafts never touch the real ones.
import { LockIcon } from "lucide-react";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
} from "@/components/ui/input-group";
import { requiredScore } from "@/lib/sandbox";
import { describeAboveMaximum, isAboveMaximum } from "@/lib/scores";
import { cn } from "@/lib/utils";

const DRAFT_NOTE = "block type-small text-muted-foreground";

// criteria: the plan's (getSandboxPlan). suggestion: the score each remaining
// task needs, or null; shown in grey. invalidScoreId: the task whose typed
// score was refused; error: why, and errorId: that message's id (AX15).
// onChange(task, text): called on every keystroke.
export function DraftScores({
    criteria,
    suggestion,
    termLabel,
    invalidScoreId,
    error,
    errorId,
    onChange,
}) {
    const draftCriteria = criteria.filter((criterion) => criterion.tasks.length > 0);
    return (
        <>
            {draftCriteria.length === 0 ? (
                <p className="m-0 type-small text-muted-foreground">
                    No tasks added for {termLabel} yet.
                </p>
            ) : (
                <div className="flex flex-col gap-4">
                    {draftCriteria.map((criterion) => (
                        <div
                            className="overflow-hidden rounded-lg border border-border bg-card"
                            key={criterion.id}
                        >
                            <h3 className="m-0 border-b border-border bg-muted px-4 py-2.5 type-small font-semibold text-foreground">
                                {criterion.path.join(" › ")}
                            </h3>
                            {criterion.tasks.map(({ task }, index) => {
                                const label = task.title || `${criterion.name} ${index + 1}`;
                                const hasOfficial =
                                    task.officialScore !== null &&
                                    task.officialScore !== undefined &&
                                    task.officialScore !== "";
                                const placeholder = criterion.usesRequired
                                    ? requiredScore(suggestion, task.maxScore ?? 100)
                                    : requiredScore(criterion.expected, task.maxScore ?? 100);
                                return (
                                    <label
                                        className="flex items-center justify-between gap-3 border-0 border-b border-solid border-border px-4 py-3 transition-colors last:border-b-0 hover:bg-muted focus-within:bg-secondary focus-within:shadow-row-active task-highlighted:animate-record-highlight motion-reduce:task-highlighted:animate-none motion-reduce:task-highlighted:bg-highlight-soft"
                                        key={task.id ?? index}
                                        data-task-id={task.id}
                                    >
                                        <span className="min-w-0 type-body font-semibold wrap-anywhere text-foreground">
                                            {label}
                                            {task.description && (
                                                <small className={cn(DRAFT_NOTE, "font-normal")}>
                                                    {task.description}
                                                </small>
                                            )}
                                            {!hasOfficial && isAboveMaximum(task) && (
                                                <small className={cn(DRAFT_NOTE, "font-normal")}>
                                                    {describeAboveMaximum(task)}
                                                </small>
                                            )}
                                        </span>
                                        {hasOfficial ? (
                                            <span className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1">
                                                <span className="type-card-title whitespace-nowrap text-foreground tabular-nums">
                                                    {task.officialScore} / {task.maxScore ?? 100}
                                                </span>
                                                <span className="flex items-center gap-1.5 type-small text-muted-foreground">
                                                    <LockIcon
                                                        aria-hidden="true"
                                                        className="size-3.5"
                                                    />
                                                    official
                                                </span>
                                            </span>
                                        ) : (
                                            <InputGroup className="w-36 shrink-0 border-self-reported bg-card has-aria-invalid:bg-warning-soft">
                                                <InputGroupInput
                                                    className="text-center text-self-reported-foreground tabular-nums"
                                                    type="text"
                                                    inputMode="numeric"
                                                    value={task.studentReportedScore ?? ""}
                                                    aria-invalid={invalidScoreId === task.id}
                                                    aria-describedby={
                                                        invalidScoreId === task.id && error
                                                            ? errorId
                                                            : undefined
                                                    }
                                                    placeholder={
                                                        placeholder === null
                                                            ? "—"
                                                            : String(placeholder)
                                                    }
                                                    onChange={(event) =>
                                                        onChange(task, event.target.value)
                                                    }
                                                    aria-label={`Draft score for ${label}`}
                                                />
                                                <InputGroupAddon
                                                    align="inline-end"
                                                    className="tabular-nums"
                                                >
                                                    <InputGroupText>
                                                        / {task.maxScore ?? 100}
                                                    </InputGroupText>
                                                </InputGroupAddon>
                                            </InputGroup>
                                        )}
                                    </label>
                                );
                            })}
                        </div>
                    ))}
                </div>
            )}
            {error && (
                <p id={errorId} className="m-0 mt-2 type-small text-destructive" role="alert">
                    {error}
                </p>
            )}
        </>
    );
}
