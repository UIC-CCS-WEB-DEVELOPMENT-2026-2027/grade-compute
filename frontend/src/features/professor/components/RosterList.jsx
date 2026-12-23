// A class's students (spec/roles/professor.md §3, T-JM-66): each student's
// name, email and section, their official Prelim, Midterm, Finals and final
// grades, their missing tasks (listed on demand), and Remove, after a
// confirmation, until the class is finalized (§15, T-JM-120).
import { useState } from "react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { isFinalized } from "@/features/professor/lib/gradeStatus";
import { getRosterRow } from "@/features/professor/lib/roster";
import { useApiAction } from "@/hooks/useApiAction";
import { formatGrade } from "@/lib/format";
import { getClassTerms } from "@/lib/terms";
import { removeStudent } from "@/services/classes";

// roster: GET /api/classes/{id}/students. schoolClass: the class, with its
// rule. onRemoved(studentId).
export function RosterList({ roster, schoolClass, onRemoved }) {
    const [missingFor, setMissingFor] = useState(null);
    const [toRemove, setToRemove] = useState(null);
    const [isRemoving, setIsRemoving] = useState(false);
    const remove = useApiAction((studentId) => removeStudent(schoolClass.id, studentId));
    const rows = roster.map((entry) => ({ entry, ...getRosterRow(entry, schoolClass.rule) }));

    return (
        <>
            <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label="Students">
                {rows.map(({ entry, terms, final, missing }) => (
                    <li
                        key={entry.id}
                        className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4"
                    >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex min-w-0 flex-col gap-0.5">
                                <span className="type-card-title wrap-anywhere text-foreground">
                                    {entry.name}
                                </span>
                                <span className="type-small wrap-anywhere text-muted-foreground">
                                    {entry.email}
                                    {entry.programSection ? ` · ${entry.programSection}` : ""}
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={missing.length === 0}
                                    onClick={() => setMissingFor({ entry, missing })}
                                    aria-label={`${missing.length} missing tasks for ${entry.name}`}
                                >
                                    {missing.length} missing
                                </Button>
                                {!isFinalized(schoolClass) && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => {
                                            setToRemove(entry);
                                            setIsRemoving(true);
                                        }}
                                        aria-label={`Remove ${entry.name}`}
                                    >
                                        Remove
                                    </Button>
                                )}
                            </div>
                        </div>
                        <dl className="m-0 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {[
                                ...getClassTerms(schoolClass.gradingPeriods).map((term) => [
                                    term.label,
                                    terms[term.key],
                                ]),
                                ["Final", final],
                            ].map(([label, grade]) => (
                                <div key={label} className="flex flex-col gap-0.5">
                                    <dt className="type-caption tracking-wide text-muted-foreground">
                                        {label.toUpperCase()}
                                    </dt>
                                    <dd className="m-0 type-body font-semibold text-foreground">
                                        {formatGrade(grade, { decimals: 1 })}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </li>
                ))}
            </ul>

            <Dialog
                open={missingFor !== null}
                onOpenChange={(open) => !open && setMissingFor(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{missingFor?.entry.name}'s missing tasks</DialogTitle>
                        <DialogDescription>
                            Tasks of this class with no official score for them yet.
                        </DialogDescription>
                    </DialogHeader>
                    <ul className="m-0 flex flex-col gap-2 pl-5 type-body">
                        {missingFor?.missing.map((task) => (
                            <li key={task.taskId}>
                                {task.termLabel} · {task.criterionName} · {task.title}
                            </li>
                        ))}
                    </ul>
                </DialogContent>
            </Dialog>

            <AlertDialog
                open={isRemoving}
                onOpenChange={(open) => {
                    if (remove.pending) return;
                    setIsRemoving(open);
                    remove.clearError();
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Remove {toRemove?.name} from {schoolClass.subjectCode}{" "}
                            {schoolClass.programSection}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Their official scores in this class, and their own tasks, scores,
                            targets and plans for it, are deleted. This can't be undone.
                        </AlertDialogDescription>
                        {remove.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {remove.error.message}
                            </p>
                        )}
                        <ServerStartingNotice show={remove.isSlow} className="m-0" />
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={remove.pending}>Keep them</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={remove.pending}
                            onClick={async () => {
                                const result = await remove.run(toRemove.studentId);
                                if (!result.ok) return;
                                setIsRemoving(false);
                                onRemoved(toRemove.studentId);
                            }}
                        >
                            {remove.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {remove.pending ? "Removing…" : "Remove student"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
