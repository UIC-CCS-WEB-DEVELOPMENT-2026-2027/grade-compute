// The invitations a professor sent to the student's email (F4, T-JM-161), above
// their subjects on the Dashboard and My Subjects and above the next step in
// Simple view (F29), each until they answer it. With none, nothing shows. A
// student who hasn't confirmed their email is asked to here (T-JM-177).
import { useEffect, useRef, useState } from "react";
import { ConfirmEmailFirst } from "@/components/ConfirmEmailFirst";
import { LoadError } from "@/components/LoadError";
import { useApiData } from "@/hooks/useApiData";
import { cn } from "@/lib/utils";
import { fetchInvitations } from "@/services/invitations";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";
import { InvitationCard } from "./InvitationCard";

// A class of a past semester isn't in the lists of the current one.
function describeJoined({ subjectName, semester, academicYear }, semesterEnded) {
    if (!semesterEnded) return `You joined ${subjectName}.`;
    return `You joined ${subjectName}. It's in My Subjects, under ${getSemesterName(semester)} ${formatAcademicYear(academicYear)}.`;
}

// onJoined(enrolment): after the student joined one of the classes. className:
// the space around the cards.
export function ClassInvitations(props) {
    return (
        <ConfirmEmailFirst className={cn("mb-8 simple-view:mb-0", props.className)}>
            <Invitations {...props} />
        </ConfirmEmailFirst>
    );
}

function Invitations({ onJoined, className }) {
    const read = useApiData(["invitations"], (signal) => fetchInvitations({ signal }));
    const [message, setMessage] = useState("");
    // The one being looked at.
    const [openId, setOpenId] = useState(null);
    const messageRef = useRef(null);
    const invitations = read.data ?? [];

    // The answered invitation is gone, so the keyboard's place moves to what came of it.
    useEffect(() => {
        if (message) messageRef.current?.focus();
    }, [message]);

    let body = null;
    if (read.error && !read.data) {
        body = <LoadError what="Your class invitations" error={read.error} onRetry={read.reload} />;
    } else if (invitations.length > 0) {
        body = (
            <ul aria-label="Class invitations" className="m-0 flex list-none flex-col gap-4 p-0">
                {invitations.map((invitation) => (
                    <InvitationCard
                        key={invitation.id}
                        invitation={invitation}
                        isOpen={openId === invitation.id}
                        onOpen={() => {
                            setMessage("");
                            setOpenId(invitation.id);
                        }}
                        onJoined={(enrolment, semesterEnded) => {
                            setMessage(describeJoined(invitation, semesterEnded));
                            read.setData((all) => all.filter(({ id }) => id !== invitation.id));
                            onJoined?.(enrolment);
                        }}
                        onDeclined={() => {
                            setMessage("Invitation declined.");
                            read.setData((all) => all.filter(({ id }) => id !== invitation.id));
                        }}
                    />
                ))}
            </ul>
        );
    }
    if (!body && !message) return null;

    return (
        <div className={className}>
            <p
                ref={messageRef}
                tabIndex={-1}
                role="status"
                className="m-0 mb-3 type-small text-muted-foreground empty:hidden"
            >
                {message}
            </p>
            {body}
        </div>
    );
}
