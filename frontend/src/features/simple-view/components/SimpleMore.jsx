// What Simple view keeps folded on a subject (F29): a task of the student's
// own, where the points of a grade under review come from, attendance and
// changed scores. Nothing in it is read from the API until it is open.
import { PlusIcon } from "lucide-react";
import { DisclosureTrigger } from "@/components/DisclosureTrigger";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { AttendanceCard } from "@/features/subjects/components/AttendanceCard";
import { GapTable } from "@/features/subjects/components/GapTable";
import { ScoreChangeHistory } from "@/features/subjects/components/ScoreChangeHistory";
import { AddTaskForm } from "@/features/term-records/components/AddTaskForm";
import { updateTermTasks } from "@/lib/grades";
import { getClosedMessage, getGradeStage } from "@/lib/gradeStatus";
import { getGradeGap } from "@/lib/review";
import { GAP_WORDS } from "../lib/simpleText";

function hasDifference(gap) {
    return Boolean(gap && (gap.differences || gap.missing || gap.ownTasks));
}

// termKey: the term. termLabel: its name, or null with one period.
// open and onOpenChange: the fold. isAdding and onAddingChange: the task form,
// which My scores can open too; focusRequest moves the focus into it. criteria,
// onEnrolmentChange and onRefused: as SimpleScores'. saver: the page's
// useScoreSaver, for the score of a task just added.
export function SimpleMore({
    enrolment,
    termKey,
    termLabel,
    criteria,
    open,
    onOpenChange,
    isAdding,
    onAddingChange,
    focusRequest,
    onEnrolmentChange,
    onRefused,
    saver,
}) {
    const { isProfessorsClass } = enrolment.class;
    const canAdd = getClosedMessage(enrolment, termKey) === null && criteria.length > 0;
    const isUnderReview = getGradeStage(enrolment, termKey) === "review";
    const gap = isUnderReview ? getGradeGap(enrolment, termKey) : null;
    const gapWords = termLabel
        ? { ...GAP_WORDS, official: `Teacher's ${termLabel} grade` }
        : GAP_WORDS;
    // A closed subject of the student's own has nothing here.
    if (!canAdd && !isProfessorsClass) return null;

    return (
        <Collapsible open={open} onOpenChange={onOpenChange}>
            <DisclosureTrigger className="-ml-2">More</DisclosureTrigger>
            <CollapsibleContent className="flex flex-col gap-6 pt-3">
                {canAdd && !isAdding && (
                    <Button
                        type="button"
                        variant="outline"
                        className="self-start"
                        onClick={() => onAddingChange(true)}
                    >
                        <PlusIcon data-icon="inline-start" aria-hidden="true" />
                        Add my own task
                    </Button>
                )}
                {canAdd && (
                    <AddTaskForm
                        enrolment={enrolment}
                        termKey={termKey}
                        criteria={criteria}
                        open={isAdding}
                        focusRequest={focusRequest}
                        onAdded={(criterionId, task, { score, another }) => {
                            onEnrolmentChange((record) =>
                                updateTermTasks(record, termKey, criterionId, (tasks) => [
                                    ...tasks,
                                    task,
                                ]),
                            );
                            if (score) saver.saveNewTaskScore(criterionId, task, score);
                            if (!another) onAddingChange(false);
                        }}
                        onRefused={onRefused}
                        onCancel={() => onAddingChange(false)}
                    />
                )}
                {hasDifference(gap) && (
                    <section
                        aria-labelledby="points"
                        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-card"
                    >
                        <h2 id="points" className="m-0 type-section-title text-foreground">
                            Where the points come from
                        </h2>
                        <GapTable gap={gap} words={gapWords} />
                    </section>
                )}
                {isProfessorsClass && (
                    // These cards have their own space above.
                    <div className="-mt-6">
                        <AttendanceCard enrolmentId={enrolment.id} />
                        <ScoreChangeHistory enrolmentId={enrolment.id} />
                    </div>
                )}
            </CollapsibleContent>
        </Collapsible>
    );
}
