// The student's answer to "What can this parent get?" (spec/roles/parent.md §8),
// before making a link and before allowing a request. It isn't asked where the site
// can't send emails.
import { useRef, useState } from "react";
import { useCanSendEmails } from "@/hooks/useCanSendEmails";

const CHOOSE = "Choose what this parent can get.";

// Returns:
//   canSendEmails     true, false, or null until it's known
//   isAsked    whether to show WeeklyEmailChoice
//   choice     its props
//   read()     what to send, { weeklyEmail } or {}, or null while there is no answer: the
//              question then says so and has the focus
//   refuse(message)   the API's own message about the answer
//   clear()    no answer again, for another parent
export function useWeeklyEmailChoice() {
    const canSendEmails = useCanSendEmails();
    const [answer, setAnswer] = useState("");
    const [error, setError] = useState("");
    const firstRef = useRef(null);
    const isAsked = canSendEmails === true || Boolean(error);

    function refuse(message) {
        setError(message);
        firstRef.current?.focus();
    }

    function read() {
        if (!isAsked) return {};
        if (!answer) {
            refuse(CHOOSE);
            return null;
        }
        return { weeklyEmail: answer === "email" };
    }

    return {
        canSendEmails,
        isAsked,
        choice: {
            value: answer,
            onChange: (value) => {
                setAnswer(value);
                setError("");
            },
            error,
            firstRef,
        },
        read,
        refuse,
        clear: () => setAnswer(""),
    };
}
