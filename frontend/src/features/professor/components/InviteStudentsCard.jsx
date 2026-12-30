// Invites students to a class by email, one or a whole list at a time
// (spec/roles/professor.md §3, T-JM-161). Every email gets the same answer
// whether or not a student has it; the ones that were skipped are listed.
import { useId, useState } from "react";
import { ConfirmEmailFirst } from "@/components/ConfirmEmailFirst";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
    MAX_EMAILS,
    SKIPPED_REASONS,
    countEmails,
    countInvitations,
    parseEmails,
} from "@/features/professor/lib/invitations";
import { useApiAction } from "@/hooks/useApiAction";
import { sendInvitations } from "@/services/invitations";

const NONE = "Enter at least one email.";
const TOO_MANY = `Send ${MAX_EMAILS} emails or fewer at a time.`;

// The API's words for the day's limit say how many are left; its other 429,
// ten requests a minute, says how long to wait (describeApiError).
function getMessage(error) {
    const isDailyLimit = error.status === 429 && error.apiMessage?.startsWith("You can send");
    return isDailyLimit ? error.apiMessage : error.message;
}

// classId: the class.
export function InviteStudentsCard({ classId }) {
    const id = useId();
    const [text, setText] = useState("");
    const [error, setError] = useState("");
    // The API's last answer: { sent, skipped }.
    const [answer, setAnswer] = useState(null);
    const send = useApiAction((emails) => sendInvitations(classId, emails));
    const emails = parseEmails(text);

    async function handleSubmit(event) {
        event.preventDefault();
        if (send.pending) return;
        setAnswer(null);
        setError("");
        if (emails.length === 0) return setError(NONE);
        if (emails.length > MAX_EMAILS) return setError(TOO_MANY);
        const result = await send.run(emails);
        if (result.ok) {
            setAnswer(result.data);
            const invalid = result.data.skipped.filter(({ reason }) => reason === "invalid");
            setText(invalid.map(({ email }) => email).join("\n"));
        } else if (result.error) {
            setError(getMessage(result.error));
        }
    }

    return (
        <Card>
            <CardContent>
                <ConfirmEmailFirst>
                    <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
                        <Field data-invalid={Boolean(error)}>
                            <FieldLabel
                                htmlFor={`${id}-emails`}
                                className="font-heading type-section-title"
                            >
                                Invite students by email
                            </FieldLabel>
                            <FieldDescription id={`${id}-help`}>
                                Paste one email or a whole list. They join once they accept.
                                CompUGrade doesn&apos;t send an email: they see the invitation when
                                they sign in. Check each email with your student first. Anyone who
                                registers with it can accept.
                            </FieldDescription>
                            <Textarea
                                id={`${id}-emails`}
                                className="max-h-60"
                                autoComplete="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                readOnly={send.pending}
                                value={text}
                                aria-invalid={Boolean(error)}
                                aria-describedby={
                                    error ? `${id}-error ${id}-help` : `${id}-help ${id}-count`
                                }
                                onChange={(event) => {
                                    setText(event.target.value);
                                    setError("");
                                }}
                            />
                            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
                        </Field>
                        <div className="flex flex-wrap items-center gap-3">
                            <Button type="submit" disabled={send.pending}>
                                {send.pending && (
                                    <Spinner data-icon="inline-start" aria-hidden="true" />
                                )}
                                {send.pending
                                    ? "Sending…"
                                    : emails.length > 0
                                      ? `Send ${countInvitations(emails.length)}`
                                      : "Send invitations"}
                            </Button>
                            <span id={`${id}-count`} className="type-small text-muted-foreground">
                                {emails.length > 0 && countEmails(emails.length)}
                            </span>
                        </div>
                        <ServerStartingNotice show={send.isSlow} className="m-0 empty:-mt-3" />
                        <div role="status" className="flex flex-col gap-2 empty:hidden">
                            {answer && (
                                <p className="m-0 type-small text-foreground">
                                    {answer.sent.length > 0
                                        ? `${countInvitations(answer.sent.length)} sent.`
                                        : "No invitations sent."}
                                </p>
                            )}
                            {answer?.skipped.length > 0 && (
                                <ul
                                    aria-label="Skipped emails"
                                    className="m-0 flex max-h-60 list-none flex-col gap-1 overflow-y-auto p-0 type-small"
                                >
                                    {answer.skipped.map(({ email, reason }) => (
                                        <li
                                            key={email}
                                            className="wrap-anywhere text-muted-foreground"
                                        >
                                            <span className="text-foreground">{email}</span>:{" "}
                                            {SKIPPED_REASONS[reason]}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </form>
                </ConfirmEmailFirst>
            </CardContent>
        </Card>
    );
}
