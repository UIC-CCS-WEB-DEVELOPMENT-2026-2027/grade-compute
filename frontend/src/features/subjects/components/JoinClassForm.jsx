// Joining a professor's class with its join code (F3, F4; spec/api.md §5.3,
// spec/roles/professor.md §6). The student types the code and sees the class
// it opens before joining. If they already track the class in a subject of
// their own, joining links it: at once when it has the class's code, otherwise
// when they say so. They see what happens to each of its tasks first
// (LinkPreview). The API's messages show under the code, and nothing is sent
// twice. Simple view (F29) has its own words and icons for the same steps.
import { useEffect, useRef, useState } from "react";
import { CheckIcon, SearchIcon, XIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { useApiAction } from "@/hooks/useApiAction";
import { useSimpleView } from "@/hooks/useSimpleView";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { cn } from "@/lib/utils";
import { joinClass, previewJoin } from "@/services/enrolments";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";
import { getStartingOutcomes, getSuggestedSubject, toOutcomePayload } from "../lib/linkPreview";
import { LinkPreview } from "./LinkPreview";
import { OwnSubjectQuestion } from "./OwnSubjectQuestion";

// The API's own words for a code it refuses (spec/api.md §5.3).
const invalidCode = (teacher) => `This code isn't valid. Ask your ${teacher} for a new one.`;
const ALREADY_IN = "You're already in this class.";
const EMPTY_CODE = "Please enter your class code.";
const NO_SUBJECT = "Choose the subject to link.";

const STANDARD = { title: "Join a Professor's Class", find: "Find class", join: "Join class" };
const SIMPLE = { title: "What is your class code?", find: "Find my class", join: "Join" };

// The code's message for a refused preview or join, or null if the refusal
// belongs to the whole form.
function codeMessage(error, teacher) {
    if (error.status === 404) return invalidCode(teacher);
    if (error.status === 409) return ALREADY_IN;
    if (error.status === 422) return error.fieldErrors.joinCode ?? null;
    return null;
}

// The refusal for tasks that changed since the preview was read, or null.
function outcomesMessage(error) {
    const field = Object.keys(error?.fieldErrors ?? {}).find((key) => key.startsWith("outcomes"));
    return field ? error.fieldErrors[field] : null;
}

// Whether the student links a subject, before they choose: the suggested one.
function startingAnswer(ownSubjects) {
    return { choice: getSuggestedSubject(ownSubjects) ? "suggested" : "none", otherId: null };
}

// onJoined(enrolment): called after the student has joined.
// onCancel(): called when the student closes the form.
// focusRequest: when it is set (not 0) or changes, focus moves to the code.
export function JoinClassForm({ onJoined, onCancel, focusRequest = 0 }) {
    const isSimple = useSimpleView();
    const teacher = useTeacherWord();
    const words = isSimple ? SIMPLE : STANDARD;
    const codeRef = useRef(null);
    useEffect(() => {
        if (focusRequest) codeRef.current?.focus();
    }, [focusRequest]);

    const [code, setCode] = useState("");
    const [codeError, setCodeError] = useState("");
    const [formError, setFormError] = useState("");
    // The class the code opens, once found: { joinCode, ...the preview }.
    const [found, setFound] = useState(null);
    // Which own subject to link: { choice: "suggested", "other" or "none", otherId }.
    const [answer, setAnswer] = useState({ choice: "none", otherId: null });
    const [answerError, setAnswerError] = useState("");
    // The outcomes the student changed, by the own subject's enrolment.
    const [edited, setEdited] = useState({});
    const preview = useApiAction(previewJoin);
    const join = useApiAction(joinClass);
    const pending = preview.pending || join.pending;

    function showError(error) {
        if (!error) return;
        const message = codeMessage(error, teacher);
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
        if (result.ok) showFound({ joinCode, ...result.data });
        else showError(result.error);
    }

    function showFound(next) {
        setFound(next);
        setAnswer(startingAnswer(next.ownSubjects));
        setAnswerError("");
        setEdited({});
    }

    const ownSubjects = found?.ownSubjects ?? [];
    const suggested = getSuggestedSubject(ownSubjects);
    const mustLink = suggested?.reason === "code";
    let linked = null;
    if (mustLink || answer.choice === "suggested") linked = suggested;
    else if (answer.choice === "other") {
        linked = ownSubjects.find((own) => own.enrolmentId === answer.otherId) ?? null;
    }
    const outcomes = linked && (edited[linked.enrolmentId] ?? getStartingOutcomes(linked));

    async function handleJoin() {
        if (pending || !found) return;
        setFormError("");
        if (answer.choice === "other" && !linked) {
            setAnswerError(NO_SUBJECT);
            return;
        }
        const { joinCode } = found;
        const result = await join.run(
            linked
                ? {
                      joinCode,
                      linkEnrolmentId: linked.enrolmentId,
                      outcomes: toOutcomePayload(outcomes),
                  }
                : { joinCode },
        );
        if (result.ok) {
            onJoined?.(result.data);
            return;
        }
        const changed = outcomesMessage(result.error);
        if (!changed) {
            showError(result.error);
            return;
        }
        // The tasks changed: show the link as it is now, to look at again.
        const again = await preview.run(joinCode);
        if (again.ok) {
            showFound({ joinCode, ...again.data });
            setFormError(changed);
        } else {
            setFound(null);
            showError(again.error);
        }
    }

    function changeCode(value) {
        setCode(value);
        setCodeError("");
        setFormError("");
        setFound(null);
    }

    const links = Boolean(linked) || answer.choice === "other";

    return (
        <div
            className={cn(
                "flex flex-col gap-4 rounded-xl border border-border p-5",
                isSimple ? "bg-card shadow-card" : "bg-muted",
            )}
        >
            <div>
                <h2
                    className={cn(
                        "m-0 text-foreground",
                        isSimple ? "type-section-title" : "type-card-title",
                    )}
                >
                    {words.title}
                </h2>
                <p className="mt-1 type-small text-muted-foreground">
                    Type the class code your {teacher} gave you. You&apos;ll see the class before
                    you join.
                </p>
            </div>

            <form className="flex flex-col gap-3" onSubmit={handleFind} noValidate>
                <Field data-invalid={Boolean(codeError)} className="gap-1.5">
                    <FieldLabel
                        htmlFor="joinCode"
                        className={cn(!isSimple && "font-normal text-muted-foreground")}
                    >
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
                        <Button
                            type="submit"
                            variant={isSimple && !found ? "default" : "outline"}
                            disabled={pending}
                        >
                            {preview.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {isSimple && !preview.pending && (
                                <SearchIcon data-icon="inline-start" aria-hidden="true" />
                            )}
                            {preview.pending ? "Finding…" : words.find}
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
                    {mustLink && (
                        <p className="m-0 border-t border-border pt-3 type-small text-foreground">
                            You already added {linked.subjectCode} yourself this semester, so
                            joining links it to this class.
                        </p>
                    )}
                    {!mustLink && ownSubjects.length > 0 && (
                        <OwnSubjectQuestion
                            suggested={suggested}
                            others={ownSubjects.filter((own) => own !== suggested)}
                            choice={answer.choice}
                            otherId={answer.otherId}
                            error={answerError}
                            onChange={(next) => {
                                setAnswer(next);
                                setAnswerError("");
                                setFormError("");
                            }}
                        />
                    )}
                </section>
            )}

            {linked && (
                <LinkPreview
                    found={found}
                    ownSubject={linked}
                    outcomes={outcomes}
                    onChange={(ownTaskId, outcome) =>
                        setEdited({
                            ...edited,
                            [linked.enrolmentId]: { ...outcomes, [ownTaskId]: outcome },
                        })
                    }
                />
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
                        {isSimple && !join.pending && (
                            <CheckIcon data-icon="inline-start" aria-hidden="true" />
                        )}
                        {join.pending ? "Joining…" : links ? "Link and join" : words.join}
                    </Button>
                )}
                <Button
                    type="button"
                    variant="outline"
                    className={cn("bg-card", !isSimple && "text-muted-foreground")}
                    onClick={onCancel}
                >
                    {isSimple && <XIcon data-icon="inline-start" aria-hidden="true" />}
                    Cancel
                </Button>
            </div>
        </div>
    );
}
