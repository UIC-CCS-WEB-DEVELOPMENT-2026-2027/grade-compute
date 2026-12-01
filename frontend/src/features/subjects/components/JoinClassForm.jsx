// Joining a professor's class with its join code (F3, F4; spec/api.md §5.3,
// spec/roles/professor.md §6). The student types the code and sees the class
// it opens before joining. If they already added the same subject themselves
// this semester, the form lists what linking changes, and joining confirms the
// link. The API's messages show under the code, and nothing is sent twice.
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { getLinkChangeLines } from "@/lib/subjects";
import { useApiAction } from "@/hooks/useApiAction";
import { joinClass, previewJoin } from "@/services/enrolments";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";

// The API's own words for a code it refuses (spec/api.md §5.3).
const INVALID_CODE = "This code isn't valid. Ask your professor for a new one.";
const ALREADY_IN = "You're already in this class.";
const EMPTY_CODE = "Please enter your class code.";

// The code's message for a refused preview or join, or null if the refusal
// belongs to the whole form.
function codeMessage(error) {
    if (error.status === 404) return INVALID_CODE;
    if (error.status === 409) return ALREADY_IN;
    if (error.status === 422) return error.fieldErrors.joinCode ?? null;
    return null;
}

// onJoined(enrolment): called after the student has joined.
// onCancel(): called when the student closes the form.
// focusRequest: when it is set (not 0) or changes, focus moves to the code.
export function JoinClassForm({ onJoined, onCancel, focusRequest = 0 }) {
    const codeRef = useRef(null);
    useEffect(() => {
        if (focusRequest) codeRef.current?.focus();
    }, [focusRequest]);

    const [code, setCode] = useState("");
    const [codeError, setCodeError] = useState("");
    const [formError, setFormError] = useState("");
    // The class the code opens, once found: { joinCode, ...the preview }.
    const [found, setFound] = useState(null);
    const preview = useApiAction(previewJoin);
    const join = useApiAction(joinClass);
    const pending = preview.pending || join.pending;

    function showError(error) {
        if (!error) return;
        const message = codeMessage(error);
        if (message) {
            setFound(null);
            setCodeError(message);
            codeRef.current?.focus();
        } else {
            setFormError(error.message);
        }
    }

    async function handleFind(event) {
        event.preventDefault();
        if (pending) return;
        setFormError("");
        const joinCode = code.trim().toUpperCase();
        if (!joinCode) {
            setCodeError(EMPTY_CODE);
            codeRef.current?.focus();
            return;
        }
        setCodeError("");
        const result = await preview.run(joinCode);
        if (result.ok) setFound({ joinCode, ...result.data });
        else showError(result.error);
    }

    async function handleJoin() {
        if (pending || !found) return;
        setFormError("");
        const result = await join.run({
            joinCode: found.joinCode,
            linkEnrolmentId: found.linksEnrolmentId ?? undefined,
        });
        if (result.ok) onJoined?.(result.data);
        else showError(result.error);
    }

    function changeCode(value) {
        setCode(value);
        setCodeError("");
        setFormError("");
        setFound(null);
    }

    const linkLines = found ? getLinkChangeLines(found.linkChanges) : [];
    const links = Boolean(found?.linksEnrolmentId);

    return (
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted p-5">
            <div>
                <h2 className="m-0 type-card-title text-foreground">
                    Join a Professor&apos;s Class
                </h2>
                <p className="mt-1 type-small text-muted-foreground">
                    Type the class code your professor gave you. You&apos;ll see the class before
                    you join.
                </p>
            </div>

            <form className="flex flex-col gap-3" onSubmit={handleFind} noValidate>
                <Field data-invalid={Boolean(codeError)} className="gap-1.5">
                    <FieldLabel htmlFor="joinCode" className="font-normal text-muted-foreground">
                        Class code
                    </FieldLabel>
                    <div className="flex items-start gap-2 max-sm:flex-col max-sm:items-stretch">
                        <Input
                            ref={codeRef}
                            id="joinCode"
                            name="joinCode"
                            value={code}
                            autoComplete="off"
                            autoCapitalize="characters"
                            spellCheck={false}
                            aria-invalid={Boolean(codeError)}
                            aria-describedby={codeError ? "join-code-error" : "join-code-hint"}
                            onChange={(event) => changeCode(event.target.value)}
                            placeholder="e.g. K7M2QX9P"
                            className="bg-card uppercase sm:max-w-56"
                        />
                        <Button type="submit" variant="outline" disabled={pending}>
                            {preview.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {preview.pending ? "Finding…" : "Find class"}
                        </Button>
                    </div>
                    {codeError ? (
                        <FieldError id="join-code-error">{codeError}</FieldError>
                    ) : (
                        <FieldDescription id="join-code-hint">
                            8 letters and digits.
                        </FieldDescription>
                    )}
                </Field>
            </form>

            {found && (
                <section
                    aria-labelledby="join-class-title"
                    className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
                >
                    <div className="flex flex-col">
                        <span className="type-small tracking-wide text-muted-foreground">
                            {found.subjectCode}
                        </span>
                        <h3
                            id="join-class-title"
                            className="m-0 type-body font-semibold text-foreground"
                        >
                            {found.subjectName}
                        </h3>
                        <span className="type-small text-muted-foreground">
                            {found.professorName}
                        </span>
                    </div>
                    <dl className="m-0 flex flex-col gap-1 type-small">
                        {[
                            ["Section", found.programSection],
                            [
                                "Semester",
                                `${getSemesterName(found.semester)}, ${formatAcademicYear(found.academicYear)}`,
                            ],
                            ["Grading rule", found.ruleName],
                        ].map(([term, value]) => (
                            <div key={term} className="flex flex-wrap gap-x-2">
                                <dt className="text-muted-foreground">{term}:</dt>
                                <dd className="m-0 text-foreground">{value}</dd>
                            </div>
                        ))}
                    </dl>
                    {links && (
                        <div className="flex flex-col gap-1.5 border-t border-border pt-3">
                            <p className="m-0 type-small font-semibold text-foreground">
                                You already added {found.subjectCode} yourself this semester.
                                Joining links it to this class:
                            </p>
                            <ul className="m-0 flex list-disc flex-col gap-1 pl-5 type-small text-muted-foreground">
                                {linkLines.map((line) => (
                                    <li key={line}>{line}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>
            )}

            <ServerStartingNotice show={preview.isSlow || join.isSlow} className="m-0" />
            {formError && (
                <Alert variant="destructive" aria-live="assertive">
                    <AlertDescription className="text-destructive">{formError}</AlertDescription>
                </Alert>
            )}

            <div className="flex flex-wrap items-center gap-2">
                {found && (
                    <Button type="button" onClick={handleJoin} disabled={pending}>
                        {join.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        {join.pending ? "Joining…" : links ? "Link and join" : "Join class"}
                    </Button>
                )}
                <Button
                    type="button"
                    variant="outline"
                    className="bg-card text-muted-foreground"
                    onClick={onCancel}
                >
                    Cancel
                </Button>
            </div>
        </div>
    );
}
