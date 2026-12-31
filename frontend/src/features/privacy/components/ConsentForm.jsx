// The Privacy Notice and the questions about it, for the signed-in person to answer
// (F31, T-JM-128): on "Before you continue", and on "I'm 18 now" in Settings.
import { useState } from "react";
import { useSaveConsent } from "@/features/privacy/hooks/useSaveConsent";
import { NO_CONSENT, getConsentErrors, toConsentFields } from "@/lib/consent";
import { ConsentFields } from "./ConsentFields";
import { NoticeSummary } from "./NoticeSummary";
import { SubmitRow } from "./SubmitRow";

// user: the signed-in user. isAdult: a student who says so by coming here, so their age
// isn't asked. headingAs: the notice's heading level. label: the button's words, where
// no parent or guardian is asked. onSaved(). children: more buttons.
export function ConsentForm({ user, isAdult = false, headingAs, label, onSaved, children }) {
    const isStudent = user.role === "student";
    const [values, setValues] = useState({ ...NO_CONSENT, age: isAdult ? "adult" : "" });
    const [errors, setErrors] = useState({});
    const save = useSaveConsent();
    const asksParent = isStudent && values.age === "minor";

    function show(found) {
        setErrors(found);
        document.getElementById(Object.keys(found)[0])?.focus();
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (save.pending) return;
        const found = getConsentErrors(values, { isStudent, ownEmail: user.email });
        if (Object.keys(found).length) return show(found);
        const { ok, error } = await save.run(toConsentFields(values, isStudent));
        if (ok) onSaved?.();
        else if (error) show(error.fieldErrors);
    }

    return (
        <>
            <NoticeSummary headingAs={headingAs} />
            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
                <ConsentFields
                    values={values}
                    onChange={(changes) => {
                        setValues((previous) => ({ ...previous, ...changes }));
                        setErrors({});
                    }}
                    errors={errors}
                    isStudent={isStudent && !isAdult}
                />
                <SubmitRow
                    save={save}
                    error={save.formError}
                    label={asksParent ? "Send the link" : label}
                    pendingLabel={asksParent ? "Sending…" : "Saving…"}
                >
                    {children}
                </SubmitRow>
            </form>
        </>
    );
}
