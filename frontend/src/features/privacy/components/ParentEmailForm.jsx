// Has a parent or guardian asked at the email a student types (F31, T-JM-128):
// another one while the first is waited for, or any after a refusal.
import { useRef, useState } from "react";
import { useSaveConsent } from "@/features/privacy/hooks/useSaveConsent";
import { NO_CONSENT, getConsentErrors, toConsentFields } from "@/lib/consent";
import { ParentEmailField } from "./ParentEmailField";
import { SubmitRow } from "./SubmitRow";

// user: the signed-in student. label: the button's words. onSent(): once the link was
// sent. autoFocus: the field was just asked for. children: more buttons.
export function ParentEmailForm({ user, label, onSent, autoFocus = false, children }) {
    const inputRef = useRef(null);
    const [parentEmail, setParentEmail] = useState("");
    const [error, setError] = useState("");
    const save = useSaveConsent();

    function show(message) {
        setError(message);
        inputRef.current?.focus();
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (save.pending) return;
        const values = { ...NO_CONSENT, age: "minor", parentEmail };
        const found = getConsentErrors(values, { isStudent: true, ownEmail: user.email });
        if (found.parentEmail) return show(found.parentEmail);

        const { ok, error: failure } = await save.run(toConsentFields(values, true));
        if (ok) onSent?.();
        else if (failure?.fieldErrors.parentEmail) show(failure.fieldErrors.parentEmail);
    }

    return (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <ParentEmailField
                ref={inputRef}
                autoFocus={autoFocus}
                value={parentEmail}
                onChange={(value) => {
                    setParentEmail(value);
                    setError("");
                }}
                error={error}
                hint="We'll ask them to agree before you can use CompUGrade."
            />
            <SubmitRow save={save} error={save.formError} label={label} pendingLabel="Sending…">
                {children}
            </SubmitRow>
        </form>
    );
}
