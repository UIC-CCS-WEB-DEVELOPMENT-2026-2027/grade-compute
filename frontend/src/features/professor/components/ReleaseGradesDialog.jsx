// "Release for review" on the Final grades tab (spec/roles/professor.md §15,
// T-JM-120, T-JM-211), for one term: the scores still missing and the tasks in
// hidden terms (T-JM-164), which only warn, an optional date to review until,
// and what changes for the students. There is no way back.
import { useId, useState } from "react";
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
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { UnsavedNote } from "@/features/professor/components/UnsavedNote";
import { missingText } from "@/features/professor/lib/gradeStatus";

// termName: the term that is released, or null with one period, which names no
// term. label: the confirming button's words, the card's. missingScores: the
// term's, by task. hasNoScores: the term has no grade (no official score, and
// no empty task counted as 0), which is said instead of naming every task.
// hiddenWarning: hiddenTerms.js's, or "". unsavedCount: the class record's
// unsaved changes in the term. action: useApiAction's release.
// onConfirm(reviewUntil or null). onClose().
export function ReleaseGradesDialog({
    termName = null,
    label,
    missingScores,
    hasNoScores = false,
    hiddenWarning = "",
    unsavedCount,
    action,
    onConfirm,
    onClose,
}) {
    const id = useId();
    const [reviewUntil, setReviewUntil] = useState("");
    const dateError = action.error?.fieldErrors.reviewUntil;
    const otherError = action.error && !dateError ? action.error.message : null;

    return (
        <AlertDialog open onOpenChange={(open) => !open && !action.pending && onClose()}>
            <AlertDialogContent className="max-h-dvh overflow-y-auto">
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        Release {termName ?? "these grades"} for review?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {termName
                            ? `Your students will see their official ${termName} grade instead of their expected one, and their sandbox for ${termName} closes.`
                            : "Your students will see their final grade instead of their expected grade, and their sandbox for this subject closes."}{" "}
                        You can still change scores, but you can't go back to entering scores.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {(missingScores.length > 0 || hasNoScores || hiddenWarning) && (
                    <div className="flex flex-col gap-1 rounded-lg bg-warning-soft p-3 type-small text-foreground">
                        <ul className="m-0 flex list-none flex-col gap-1 p-0">
                            {hiddenWarning && <li>{hiddenWarning}</li>}
                            {hasNoScores ? (
                                <li>
                                    {termName} has no official scores, so it won't count in the
                                    final grade.
                                </li>
                            ) : (
                                missingScores.map((missing) => (
                                    <li key={missing.taskId}>
                                        {missingText(missing.count)} for {missing.title}.
                                    </li>
                                ))
                            )}
                        </ul>
                        <p className="m-0 font-semibold">Release anyway?</p>
                    </div>
                )}
                <UnsavedNote count={unsavedCount} termName={termName} />
                <Field data-invalid={Boolean(dateError)}>
                    <FieldLabel htmlFor={`${id}-until`}>Review until (optional)</FieldLabel>
                    <Input
                        id={`${id}-until`}
                        type="date"
                        value={reviewUntil}
                        aria-invalid={Boolean(dateError)}
                        aria-describedby={dateError ? `${id}-error` : undefined}
                        onChange={(event) => {
                            setReviewUntil(event.target.value);
                            action.clearError();
                        }}
                    />
                    <FieldDescription>
                        Your students see this date. Nothing happens by itself when it passes.
                    </FieldDescription>
                    {dateError && <FieldError id={`${id}-error`}>{dateError}</FieldError>}
                </Field>
                {otherError && (
                    <p role="alert" className="m-0 type-small text-destructive">
                        {otherError}
                    </p>
                )}
                <ServerStartingNotice show={action.isSlow} className="m-0" />
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={action.pending}>Not yet</AlertDialogCancel>
                    <AlertDialogAction
                        disabled={action.pending}
                        onClick={() => onConfirm(reviewUntil || null)}
                    >
                        {action.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {action.pending ? "Releasing…" : label}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
