// One task in Current Term Records: its name, whose score it is, the score,
// and a box for the student's own score while there is no official one.
//
// While scores are being entered a task has one row with everything. Once the
// final grades are released (F27) it has a row per group: the "official" one
// shows the professor's score or that there is none, the "own" one the
// student's.
//
// One of the professor's tasks also has a More menu, to ask the professor
// about its score, and says where the student's question is (F28).
import { useId, useRef } from "react";
import { EllipsisIcon, LockIcon } from "lucide-react";
import { DraftInput } from "@/components/DraftInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon } from "@/components/ui/input-group";
import { describeStudentStatus } from "@/lib/questions";
import { describeAboveMaximum, isAboveMaximum } from "@/lib/scores";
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
            note: group === "own" || isAboveMaximum(task) ? "Not counted" : "No official score",
        };
    }
    return { score: "—", note: "No official score" };
}

// The ⋯ menu at the end of a row. Both choices are called with the button, so
// it can take the focus back when their dialog closes.
function MoreMenu({ name, onAsk, onSeeQuestion }) {
    const buttonRef = useRef(null);
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        ref={buttonRef}
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`More for ${name}`}
                        className="shrink-0 max-sm:absolute max-sm:top-1.5 max-sm:right-1"
                    />
                }
            >
                <EllipsisIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto">
                <DropdownMenuGroup>
                    {onSeeQuestion && (
                        <DropdownMenuItem onClick={() => onSeeQuestion(buttonRef.current)}>
                            See your question
                        </DropdownMenuItem>
                    )}
                    {onAsk && (
                        <DropdownMenuItem onClick={() => onAsk(buttonRef.current)}>
                            Ask about this score
                        </DropdownMenuItem>
                    )}
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

// category: the criterion's name. group: "official" or "own" once released.
// canEdit: whether the student can still change the subject. zeroEmpty: the
// rule counts a missing official score as zero. isInvalid: the typed score was
// refused; errorId: the id of the message that says why. acceptTyping(text)
// and onCommit(text): from DraftInput. questionStatus: the task's newest
// question's, if any. onAsk(button) and onSeeQuestion(button): the More menu's
// choices, each left out when it doesn't apply. withMenu: other rows beside
// this one have the menu, so this one keeps its place free.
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
    questionStatus = null,
    onAsk = null,
    onSeeQuestion = null,
    withMenu = false,
}) {
    const name = taskName(task, category);
    const displayName =
        task.isCustomTask && !name.toLowerCase().startsWith(category.toLowerCase())
            ? `${category} - ${name}`
            : name;
    const owner = getOwner(task, group);
    const hasInput = canEdit && group !== "official" && !hasOfficialScore(task);
    const isLocked = group !== "own" && hasOfficialScore(task);
    const { score, note } = getScoreText(task, { group, zeroEmpty, showsOwn: !hasInput });
    const Heading = group ? "h4" : "h3";
    const hasMenu = Boolean(onAsk || onSeeQuestion);
    const noteId = useId();
    // Says why the student's score stopped counting, unless something else is
    // wrong with what they typed.
    const isAbove = hasInput && !isInvalid && isAboveMaximum(task);

    return (
        <div
            className={cn(
                "relative flex min-h-20 items-center justify-between gap-4 border-b border-border bg-card px-(--card-spacing) py-4 group-last-of-type/section:border-b-0 task-highlighted:animate-record-highlight max-sm:flex-col max-sm:items-start max-sm:gap-2.5 motion-reduce:task-highlighted:animate-none motion-reduce:task-highlighted:bg-highlight-soft",
                (task.isCustomTask || group === "own") && "bg-muted/60",
            )}
            // A professor's task is found by its official row (focusTaskRow).
            data-task-id={group === "own" && !task.isCustomTask ? undefined : task.id}
        >
            <div className={cn("min-w-0 flex-1", hasMenu && "max-sm:pr-12")}>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                    <span
                        className={cn(
                            "max-w-full rounded-md px-2 py-0.5 type-small font-semibold wrap-anywhere",
                            owner === "official"
                                ? "bg-muted text-foreground"
                                : "bg-secondary text-secondary-foreground",
                        )}
                    >
                        {category}
                    </span>
                    <Heading className="m-0 type-body font-semibold wrap-anywhere text-foreground">
                        {displayName}
                    </Heading>
                </div>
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
                {questionStatus && (
                    <p className="m-0 mt-1.5 type-small text-muted-foreground">
                        Your question:{" "}
                        <span className="font-semibold text-foreground">
                            {describeStudentStatus(questionStatus)}
                        </span>
                    </p>
                )}
            </div>
            {!(group === "own" && hasInput) && (
                <div className="flex min-w-24 shrink-0 flex-col items-end gap-1.5 max-sm:min-w-0 max-sm:items-start">
                    <strong className="type-card-title text-foreground tabular-nums">
                        {score}
                    </strong>
                    <small className="flex items-center gap-1.5 type-small text-muted-foreground">
                        {isLocked && <LockIcon aria-hidden="true" className="size-3.5 shrink-0" />}
                        {note}
                    </small>
                </div>
            )}
            {hasInput && (
                <div className="flex shrink-0 flex-col items-end gap-1.5 max-sm:items-start">
                    <InputGroup className="w-36 border-self-reported bg-card has-aria-invalid:bg-warning-soft max-md:w-44">
                        <DraftInput
                            type="text"
                            inputMode="numeric"
                            min="0"
                            max={task.maxScore}
                            placeholder="Add Score"
                            aria-label={`Private score for ${displayName}`}
                            aria-invalid={isInvalid || isAbove}
                            aria-describedby={isAbove ? noteId : errorId}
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
                    {isAbove && (
                        <p
                            id={noteId}
                            className="m-0 max-w-56 text-right type-small text-foreground max-sm:max-w-none max-sm:text-left"
                        >
                            {describeAboveMaximum(task)}
                        </p>
                    )}
                </div>
            )}
            {hasMenu ? (
                <MoreMenu name={displayName} onAsk={onAsk} onSeeQuestion={onSeeQuestion} />
            ) : (
                withMenu && (
                    <span aria-hidden="true" className="size-control shrink-0 max-sm:hidden" />
                )
            )}
        </div>
    );
}
