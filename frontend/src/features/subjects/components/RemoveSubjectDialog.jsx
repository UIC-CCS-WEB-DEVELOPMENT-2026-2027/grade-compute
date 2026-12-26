// Remove-subject confirmation (F5): the student's own subject is deleted, and a
// professor's class is left, which keeps its records (T-JM-161). Cancel, Escape or a backdrop click keep the
// subject; focus starts on "No, keep it" or "Stay".
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { removeEnrolment } from "@/services/enrolments";

function getWords(subject, teacher) {
    if (subject && !subject.isOwnSubject) {
        return {
            title: `Leave ${subject.subjectCode}?`,
            description: `Your ${teacher} keeps your official scores, questions and attendance. If you join again, everything comes back, your own scores and targets too.`,
            keep: "Stay",
            confirm: "Leave class",
            pending: "Leaving…",
        };
    }
    return {
        title: "Remove this subject?",
        description: `Remove “${subject?.subjectCode} - ${subject?.subjectName}” and its personal grade records from your list? Other students will not be affected.`,
        keep: "No, keep it",
        confirm: "Yes, remove it",
        pending: "Removing…",
    };
}

// subject: { enrolmentId, subjectCode, subjectName, isOwnSubject } or null. It stays set
// while the dialog closes, so its text doesn't disappear during the closing
// animation. onRemoved(enrolmentId): called once the API removed it; a failure
// keeps the dialog open with the API's message.
export function RemoveSubjectDialog({ subject, open, onOpenChange, onRemoved }) {
    const removal = useApiAction(removeEnrolment);
    const words = getWords(subject, useTeacherWord());

    const change = (nextOpen) => {
        if (removal.pending) return;
        onOpenChange(nextOpen);
        removal.clearError();
    };

    const remove = async () => {
        const { enrolmentId } = subject;
        const result = await removal.run(enrolmentId);
        if (!result.ok) return;
        onOpenChange(false);
        onRemoved(enrolmentId);
    };

    return (
        <AlertDialog open={open} onOpenChange={change}>
            <AlertDialogContent onOverlayClick={() => change(false)}>
                <AlertDialogHeader>
                    <AlertDialogMedia className="bg-destructive/10 text-destructive">
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path
                                d="M12 8v5m0 3.5h.01M10.3 3.9 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3l-7.5-13.1a2 2 0 0 0-3.4 0Z"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </svg>
                    </AlertDialogMedia>
                    <AlertDialogTitle>{words.title}</AlertDialogTitle>
                    <AlertDialogDescription>{words.description}</AlertDialogDescription>
                    {removal.error && (
                        <p role="alert" className="m-0 type-small text-destructive">
                            {removal.error.message}
                        </p>
                    )}
                    <ServerStartingNotice show={removal.isSlow} className="m-0" />
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={removal.pending}>{words.keep}</AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        disabled={removal.pending}
                        onClick={remove}
                    >
                        {removal.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {removal.pending ? words.pending : words.confirm}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
