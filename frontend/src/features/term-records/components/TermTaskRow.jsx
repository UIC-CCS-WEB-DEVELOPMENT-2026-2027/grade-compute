// One task in Current Term Records: its name, where its score comes from, the
// official score, and a box for the student's own score while there is no
// official one.
import { DraftInput } from "@/components/DraftInput";
import { Badge } from "@/components/ui/badge";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { cn } from "@/lib/utils";
import { hasOfficialScore, taskName } from "../lib/taskText";

// category: the criterion's name. isInvalid: the typed score was refused;
// errorId: the id of the message that says why. acceptTyping(text) and
// onCommit(text): from DraftInput.
export function TermTaskRow({ task, category, isInvalid, errorId, acceptTyping, onCommit }) {
    const name = taskName(task, category);
    const displayName =
        task.isCustomTask && !name.toLowerCase().startsWith(category.toLowerCase())
            ? `${category} - ${name}`
            : name;
    const isOfficialLocked = hasOfficialScore(task);
    return (
        <div
            className={cn(
                "flex min-h-20 items-center justify-between gap-4 border-b border-border bg-card px-4 py-3.5 group-last-of-type/section:border-b-0 task-highlighted:animate-record-highlight max-sm:flex-col max-sm:items-start max-sm:gap-2.5 max-sm:px-2.5 motion-reduce:task-highlighted:animate-none motion-reduce:task-highlighted:bg-highlight-soft",
                task.isCustomTask && "bg-secondary/40",
            )}
            data-task-id={task.id}
        >
            <div className="min-w-0 flex-1">
                <h3 className="m-0 type-body font-semibold wrap-anywhere text-foreground">
                    {displayName}
                </h3>
                <p className="mt-1.5 type-small text-muted-foreground">
                    {task.isCustomTask ? (
                        <>
                            <Badge
                                variant="outline"
                                className="mr-1.5 border-self-reported/40 bg-card text-self-reported-foreground"
                            >
                                Custom Addition
                            </Badge>{" "}
                            Student-created · Private
                        </>
                    ) : !isOfficialLocked ? (
                        <>
                            <Badge
                                variant="outline"
                                className="mr-1.5 border-self-reported/40 bg-card text-self-reported-foreground"
                            >
                                Self Reported
                            </Badge>{" "}
                            Student entry · Not an official grade
                        </>
                    ) : (
                        "Professor-recorded assessment"
                    )}
                </p>
            </div>
            <div className="flex min-w-24 shrink-0 flex-col items-end gap-1.5 max-sm:min-w-0 max-sm:items-start">
                <strong className="type-body font-semibold text-foreground tabular-nums">
                    {isOfficialLocked ? `${task.officialScore} / ${task.maxScore}` : "—"}
                </strong>
                <small className="type-small text-muted-foreground">
                    {isOfficialLocked ? "Locked · Official" : "No official score"}
                </small>
            </div>
            {!isOfficialLocked ? (
                <div className="shrink-0">
                    <InputGroup className="w-36 border-self-reported bg-card has-aria-invalid:bg-warning-soft max-md:w-44">
                        <DraftInput
                            type="text"
                            inputMode="numeric"
                            min="0"
                            max={task.maxScore}
                            placeholder="Add Score"
                            aria-label={`Private score for ${displayName}`}
                            aria-invalid={isInvalid}
                            aria-describedby={errorId}
                            value={task.studentReportedScore}
                            acceptTyping={acceptTyping}
                            onCommit={onCommit}
                            className="text-center text-primary tabular-nums"
                        />
                        <InputGroupAddon
                            align="inline-end"
                            className="gap-2 text-muted-foreground tabular-nums"
                        >
                            <span>/</span>
                            <span className="min-w-8 text-center">{task.maxScore ?? "Max"}</span>
                        </InputGroupAddon>
                    </InputGroup>
                </div>
            ) : null}
        </div>
    );
}
