// What the class record asks or shows over the sheet (spec/roles/professor.md
// §5, §9, §11): leaving with unsaved changes, discarding them, a task's details,
// deleting a task or a session, and a score's changes. Nothing here is saved:
// what they change waits for the record's Save.
import { memo, useState } from "react";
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
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { TaskForm } from "@/features/professor/components/TaskForm";
import { plural } from "@/features/professor/lib/record";
import { formatSessionDate } from "@/features/professor/lib/recordAttendance";
import { formatWhen } from "@/lib/format";

// A question with two answers: cancel, and the one that can't be undone.
function Question({ open, title, cancel, action, onCancel, onAction, finalFocus, children }) {
    return (
        <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
            <AlertDialogContent finalFocus={finalFocus}>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{children}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>{cancel}</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={onAction}>
                        {action}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

// classLabel: "CS301 BSCS-3A". changeCount: unsaved changes, while a question
// here names them. leaving: the professor is leaving the class's page with them (onStay, onLeave). dialog:
// what else is open, or null: { kind: "discard" }, { kind: "editTask", task (a
// record task) }, { kind: "deleteTask", task, scores (how many are saved),
// questions (what goes with it, in words) }, { kind: "deleteSession", session },
// { kind: "discardTerm", term, label, count (its unsaved changes) }, or
// { kind: "history", title, name, changes (newest first) }. onClose closes it.
// discardFocus: where the focus goes once a term's changes are discarded (or
// true, back to the button).
export const RecordDialogs = memo(function RecordDialogs({
    classLabel,
    changeCount,
    leaving,
    dialog,
    onStay,
    onLeave,
    onClose,
    onDiscard,
    onDiscardTerm,
    discardFocus,
    onEditTask,
    onDeleteTask,
    onDeleteSession,
}) {
    const open = (kind) => (dialog?.kind === kind ? dialog : null);
    const editing = open("editTask");
    const deleting = open("deleteTask");
    const deletingSession = open("deleteSession");
    const history = open("history");
    const discarding = open("discardTerm");
    // The words stay while the dialog closes.
    const [asked, setAsked] = useState(null);
    if (discarding && discarding !== asked) setAsked(discarding);
    const oneChange = asked?.count === 1;
    return (
        <>
            <Question
                open={leaving}
                title="Leave without saving?"
                cancel="Stay"
                action="Leave"
                onCancel={onStay}
                onAction={onLeave}
            >
                Your {plural(changeCount, "unsaved change")} in this class record will be lost.
            </Question>

            <Question
                open={open("discard") !== null}
                title={`Discard ${plural(changeCount, "unsaved change")}?`}
                cancel="Keep them"
                action="Discard changes"
                onCancel={onClose}
                onAction={onDiscard}
            >
                Every cell goes back to what was saved.
            </Question>

            <Question
                open={discarding !== null}
                title={`Discard your ${asked?.label} changes?`}
                cancel="Keep them"
                action={`Discard ${asked?.label} changes`}
                onCancel={onClose}
                onAction={() => onDiscardTerm(discarding.term)}
                finalFocus={discardFocus}
            >
                Your {plural(asked?.count, "unsaved change")} in {asked?.label}{" "}
                {oneChange ? "is" : "are"} removed, and Undo can&apos;t bring{" "}
                {oneChange ? "it" : "them"} back. Your changes in other terms stay.
            </Question>

            <Dialog open={editing !== null} onOpenChange={(next) => !next && onClose()}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Edit {editing?.task.title}</DialogTitle>
                    </DialogHeader>
                    {editing && (
                        <TaskForm
                            key={editing.task.ref}
                            initial={{
                                title: editing.task.title,
                                description: editing.task.description,
                                maxScore: editing.task.maxText,
                            }}
                            submitLabel="Done"
                            onCancel={onClose}
                            onSave={(fields) => onEditTask(editing.task.ref, fields)}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <Question
                open={deleting !== null}
                title={`Delete ${deleting?.task.title ?? ""}?`}
                cancel="Keep it"
                action="Delete task"
                onCancel={onClose}
                onAction={() => onDeleteTask(deleting.task.id)}
            >
                Its {deleting?.scores ?? 0} official scores in {classLabel} will be deleted too when
                you save.
                {deleting?.questions}
            </Question>

            <Question
                open={deletingSession !== null}
                title={`Delete the session on ${
                    deletingSession ? formatSessionDate(deletingSession.session.heldOn) : ""
                }?`}
                cancel="Keep it"
                action="Delete session"
                onCancel={onClose}
                onAction={() => onDeleteSession(deletingSession.session.id)}
            >
                Its marks are deleted too when you save.
            </Question>

            <Dialog open={history !== null} onOpenChange={(next) => !next && onClose()}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            Changes to {history?.title} for {history?.name}
                        </DialogTitle>
                        <DialogDescription>Newest first.</DialogDescription>
                    </DialogHeader>
                    <ul className="m-0 flex flex-col gap-3 pl-5 type-body">
                        {history?.changes.map((change) => (
                            <li key={change.id}>
                                {change.oldScore} → {change.newScore ?? "no score"}, by{" "}
                                {change.changedBy ?? "a former account"} on{" "}
                                {formatWhen(change.changedAt)}
                                {change.reason ? `: ${change.reason}` : ""}
                            </li>
                        ))}
                    </ul>
                </DialogContent>
            </Dialog>
        </>
    );
});
