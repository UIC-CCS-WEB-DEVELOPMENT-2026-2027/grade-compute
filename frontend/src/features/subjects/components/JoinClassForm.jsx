// Joining a professor's class with its join code (F3, F4; spec/api.md §5.3,
// spec/roles/professor.md §6). The student types the code and sees the class
// it opens before joining. If they already track the class in a subject of
// their own, joining links it: at once when it has the class's code, otherwise
// when they say so. They see what happens to each of its tasks first
// (FoundClass). The API's messages show under the code, and nothing is sent
// twice. Simple view (F29) has its own words and icons for the same steps.
import { useEffect, useRef, useState } from "react";
import { SearchIcon, XIcon } from "lucide-react";
import { ConfirmEmailFirst } from "@/components/ConfirmEmailFirst";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useSimpleView } from "@/hooks/useSimpleView";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { cn } from "@/lib/utils";
import { joinClass, previewJoin } from "@/services/enrolments";
import { useJoinClass } from "../hooks/useJoinClass";
import { FoundClass } from "./FoundClass";
import { JoinButton } from "./JoinButton";

// The API's own words for a code it refuses (spec/api.md §5.3).
const invalidCode = (teacher) => `This code isn't valid. Ask your ${teacher} for a new one.`;
const ALREADY_IN = "You're already in this class.";
const EMPTY_CODE = "Please enter your class code.";

const STANDARD = { title: "Join a Professor's Class", find: "Find class" };
const SIMPLE = { title: "What is your class code?", find: "Find my class" };

// The code's message for a refused preview or join, or null if the refusal
// belongs to the whole form.
function codeMessage(error, teacher) {
    if (error.status === 404) return invalidCode(teacher);
    if (error.status === 409) return ALREADY_IN;
    if (error.status === 422) return error.fieldErrors.joinCode ?? null;
    return null;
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
    const joining = useJoinClass({
        read: previewJoin,
        send: (joinCode, link) => joinClass({ joinCode, ...link }),
        onJoined,
        onRefused: (error) => {
            const message = codeMessage(error, teacher);
            if (!message) return false;
            setCodeError(message);
            codeRef.current?.focus();
            return true;
        },
    });
    const { found } = joining;

    function handleFind(event) {
        event.preventDefault();
        if (joining.pending) return;
        const joinCode = code.trim().toUpperCase();
        if (!joinCode) {
            setCodeError(EMPTY_CODE);
            codeRef.current?.focus();
            return;
        }
        setCodeError("");
        joining.find(joinCode);
    }

    function changeCode(value) {
        setCode(value);
        setCodeError("");
        joining.reset();
    }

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

            <ConfirmEmailFirst>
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
                                disabled={joining.pending}
                            >
                                {joining.isFinding && (
                                    <Spinner data-icon="inline-start" aria-hidden="true" />
                                )}
                                {isSimple && !joining.isFinding && (
                                    <SearchIcon data-icon="inline-start" aria-hidden="true" />
                                )}
                                {joining.isFinding ? "Finding…" : words.find}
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
            </ConfirmEmailFirst>

            <FoundClass joining={joining} />

            <div className="flex flex-wrap items-center gap-2">
                {found && <JoinButton joining={joining} />}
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
