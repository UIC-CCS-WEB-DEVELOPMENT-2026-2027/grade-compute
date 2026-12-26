// One class invitation (F4, T-JM-161): who sent it and for which class. Review
// opens the class as its code would, to join it or decline.
import { useEffect, useId, useRef, useState } from "react";
import { EyeIcon, MailIcon, XIcon } from "lucide-react";
import { ProfessorContact } from "@/components/ProfessorContact";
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
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { useSimpleView } from "@/hooks/useSimpleView";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { acceptInvitation, declineInvitation, previewInvitation } from "@/services/invitations";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";
import { useJoinClass } from "../hooks/useJoinClass";
import { FoundClass } from "./FoundClass";
import { JoinButton } from "./JoinButton";

const GONE = "This invitation isn't there any more.";

// invitation: GET /api/invitations' entry. isOpen: the one being looked at;
// onOpen() asks for it. onJoined(enrolment, semesterEnded), onDeclined().
export function InvitationCard({ invitation, isOpen, onOpen, onJoined, onDeclined }) {
    const id = useId();
    const isSimple = useSimpleView();
    const teacher = useTeacherWord();
    const [isDeclining, setIsDeclining] = useState(false);
    const [refusal, setRefusal] = useState("");
    const decline = useApiAction(() => declineInvitation(invitation.id));
    const joining = useJoinClass({
        read: previewInvitation,
        send: acceptInvitation,
        onJoined: (enrolment) => onJoined(enrolment, joining.found.semesterEnded),
        // Cancelled, or the student joined with the code meanwhile.
        onRefused: (error) => {
            if (error.status !== 404 && error.status !== 409) return false;
            setRefusal(error.status === 404 ? GONE : (error.apiMessage ?? error.message));
            return true;
        },
    });
    const found = isOpen ? joining.found : null;
    const titleRef = useRef(null);
    const isFound = Boolean(found);

    // Review is gone once the class shows, so the keyboard's place moves to it.
    useEffect(() => {
        if (isFound) titleRef.current?.focus();
    }, [isFound]);

    async function handleDecline() {
        const result = await decline.run();
        if (!result.ok && result.error?.status !== 404) return;
        setIsDeclining(false);
        onDeclined();
    }

    return (
        <li
            aria-labelledby={`${id}-title`}
            className="flex flex-col gap-4 rounded-xl border border-highlight-strong bg-highlight-soft p-5"
        >
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 flex-1 basis-64 items-center gap-4">
                    <span
                        aria-hidden="true"
                        className="grid size-10 shrink-0 place-items-center rounded-lg bg-highlight text-highlight-text"
                    >
                        <MailIcon className="size-5" />
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                        <h2
                            id={`${id}-title`}
                            className="m-0 type-card-title wrap-anywhere text-foreground"
                        >
                            {isSimple
                                ? `Your teacher invited you to ${invitation.subjectName}.`
                                : `${invitation.professorName} invited you to ${invitation.subjectCode} ${invitation.subjectName}`}
                        </h2>
                        <p className="m-0 type-small wrap-anywhere text-muted-foreground">
                            {isSimple && `${invitation.professorName} · `}
                            {invitation.programSection} · {getSemesterName(invitation.semester)}{" "}
                            {formatAcademicYear(invitation.academicYear)}
                        </p>
                        {/* Once it's open, the class under it explains the badge. */}
                        <ProfessorContact of={invitation} isShort={Boolean(found)} />
                    </div>
                </div>
                {!found && (
                    <Button
                        type="button"
                        disabled={joining.pending}
                        aria-describedby={`${id}-title`}
                        onClick={() => {
                            setRefusal("");
                            onOpen();
                            joining.find(invitation.id);
                        }}
                    >
                        {joining.isFinding ? (
                            <Spinner data-icon="inline-start" aria-hidden="true" />
                        ) : (
                            isSimple && <EyeIcon data-icon="inline-start" aria-hidden="true" />
                        )}
                        {joining.isFinding ? "Opening…" : isSimple ? "Look at it" : "Review"}
                    </Button>
                )}
            </div>

            {isOpen && <FoundClass joining={joining} titleRef={titleRef} />}
            {refusal && (
                <p role="alert" className="m-0 type-small text-destructive">
                    {refusal}
                </p>
            )}

            {found && (
                <div className="flex flex-wrap items-center gap-2">
                    <JoinButton joining={joining} />
                    <Button
                        type="button"
                        variant="outline"
                        className="bg-card"
                        disabled={joining.pending}
                        onClick={() => setIsDeclining(true)}
                    >
                        {isSimple && <XIcon data-icon="inline-start" aria-hidden="true" />}
                        Decline
                    </Button>
                </div>
            )}

            <AlertDialog
                open={isDeclining}
                onOpenChange={(open) => {
                    if (decline.pending) return;
                    setIsDeclining(open);
                    decline.clearError();
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Decline this invitation?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Your {teacher} isn&apos;t told. If you change your mind, use the class
                            code or ask your {teacher}.
                        </AlertDialogDescription>
                        {decline.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {decline.error.message}
                            </p>
                        )}
                        <ServerStartingNotice show={decline.isSlow} className="m-0" />
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={decline.pending}>Keep it</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={decline.pending}
                            onClick={handleDecline}
                        >
                            {decline.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {decline.pending ? "Declining…" : "Decline"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </li>
    );
}
