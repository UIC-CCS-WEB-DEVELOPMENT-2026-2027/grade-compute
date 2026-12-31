// "Before you continue" (F31, T-JM-128): the notice and the questions, for an account
// nobody has agreed for yet.
import { ConsentForm } from "./ConsentForm";

export function ConsentNeeded({ user }) {
    return (
        <>
            <p className="m-0 type-body text-foreground">
                CompUGrade now asks everyone to agree to its Privacy Notice. Your records stay as
                they are.
            </p>
            <ConsentForm user={user} label="Continue" />
        </>
    );
}
