// The invitations a professor sent to the student's email (F4, T-JM-161), above
// their subjects on the Dashboard and My Subjects and above the next step in
// Simple view (F29), each until they answer it. With none, nothing shows.
import { useState } from "react";
import { LoadError } from "@/components/LoadError";
import { useApiData } from "@/hooks/useApiData";
import { fetchInvitations } from "@/services/invitations";
import { InvitationCard } from "./InvitationCard";

// onJoined(enrolment): after the student joined one of the classes. className:
// the space around the cards.
export function ClassInvitations({ onJoined, className }) {
    const read = useApiData(["invitations"], (signal) => fetchInvitations({ signal }));
    const [message, setMessage] = useState("");
    // The one being looked at.
    const [openId, setOpenId] = useState(null);
    const invitations = read.data ?? [];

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
                        onJoined={(enrolment) => {
                            setMessage(`You joined ${invitation.subjectName}.`);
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
            <p role="status" className="m-0 mb-3 type-small text-muted-foreground empty:hidden">
                {message}
            </p>
            {body}
        </div>
    );
}
