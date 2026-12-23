// One task in Current Term Records: its name, whose score it is, the score,
// and a box for the student's own score while there is no official one.
//
// While scores are being entered a task has one row with everything. Once the
// final grades are released (F27) it has a row per group: the "official" one
// shows the professor's score or that there is none, the "own" one the
// student's.
import { DraftInput } from "@/components/DraftInput";
import { Badge } from "@/components/ui/badge";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { cn } from "@/lib/utils";
import { hasOfficialScore, hasOwnScore, taskName } from "../lib/taskText";

// Whose score a row shows, in words and in the token's color.
const OWNERS = {
    official: { label: "Official", className: "border-official/40 text-official" },
    yours: {
        label: "Your score",
        className: "border-self-reported/40 text-self-reported-foreground",
    },
    ownTask: {
        label: "Your own task",
        className: "border-self-reported/40 text-self-reported-foreground",
    },
};

function getOwner(task, group) {
    if (group === "official") return "official";
    if (task.isCustomTask) return "ownTask";
    return group === "own" || !hasOfficialScore(task) ? "yours" : "official";
}

const NOTES = {
    official: "Recorded by your professor",
    yours: "On your professor's task · Private",
    ownTask: "Private",
};

// The score as text, and what it means: { score, note }.
function getScoreText(task, { group, zeroEmpty, showsOwn }) {
    if (group !== "own" && hasOfficialScore(task)) {
        return { score: `${task.officialScore} / ${task.maxScore}`, note: "Locked · Official" };
    }
    if (group === "official") {
        return { score: "No score", note: zeroEmpty ? "Counts as zero" : "Not counted" };
    }
    if (showsOwn && hasOwnScore(task)) {
        return {
            score: `${task.studentReportedScore} / ${task.maxScore}`,
            note: group === "own" ? "Not counted" : "No official score",
        };
    }
    return { score: "—", note: "No official score" };
}

// category: the criterion's name. group: "official" or "own" once released.
// canEdit: whether the student can still change the subject. zeroEmpty: the
// rule counts a missing official score as zero. isInvalid: the typed score was
// refused; errorId: the id of the message that says why. acceptTyping(text)
// and onCommit(text): from DraftInput.
export function TermTaskRow({
    task,
    category,
    group,
    canEdit,
    zeroEmpty = false,
    isInvalid,
    errorId,
    acceptTyping,
    onCommit,
}) {
    const name = taskName(task, category);
    const displayName =
        task.isCustomTask && !name.toLowerCase().startsWith(category.toLowerCase())
            ? `${category} - ${name}`
            : name;
    const owner = getOwner(task, group);
    const hasInput = canEdit && group !== "official" && !hasOfficialScore(task);
    const { score, note } = getScoreText(task, { group, zeroEmpty, showsOwn: !hasInput });
    const Heading = group ? "h4" : "h3";

    return (
        <div
            className={cn(
                "flex min-h-20 items-center justify-between gap-4 border-b border-border bg-card px-4 py-3.5 group-last-of-type/section:border-b-0 task-highlighted:animate-record-highlight max-sm:flex-col max-sm:items-start max-sm:gap-2.5 max-sm:px-2.5 motion-reduce:task-highlighted:animate-none motion-reduce:task-highlighted:bg-highlight-soft",
                (task.isCustomTask || group === "own") && "bg-secondary/40",
            )}
            // A professor's task is found by its official row (focusTaskRow).
            data-task-id={group === "own" && !task.isCustomTask ? undefined : task.id}
        >
            <div className="min-w-0 flex-1">
                <Heading className="m-0 type-body font-semibold wrap-anywhere text-foreground">
                    {displayName}
                </Heading>
                <p className="mt-1.5 type-small text-muted-foreground">
                    <Badge
                        variant="outline"
                        className={cn("mr-1.5 bg-card", OWNERS[owner].className)}
                    >
                        {OWNERS[owner].label}
                    </Badge>{" "}
                    {owner === "official" && !hasOfficialScore(task)
                        ? "Your professor's task"
                        : NOTES[owner]}
                </p>
            </div>
            {!(group === "own" && hasInput) && (
                <div className="flex min-w-24 shrink-0 flex-col items-end gap-1.5 max-sm:min-w-0 max-sm:items-start">
                    <strong className="type-body font-semibold text-foreground tabular-nums">
                        {score}
                    </strong>
                    <small className="type-small text-muted-foreground">{note}</small>
                </div>
            )}
            {hasInput && (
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
            )}
        </div>
    );
}
