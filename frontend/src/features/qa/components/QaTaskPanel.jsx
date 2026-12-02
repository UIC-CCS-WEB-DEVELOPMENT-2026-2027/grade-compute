// The QA task panel (F25), on the test site only: the Header renders it only in
// a build with VITE_QA_PANEL=true, and it shows nothing for an account that
// isn't a QA tester's (the API answers 404). It gives the tester's current
// task, the steps only when asked, and no help with the interface itself. A
// task in parts says which of the tester's accounts each part needs (T-JM-58);
// a task that waits for the next day says when it opens.
import { useId, useState } from "react";
import { ClipboardList } from "lucide-react";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { useSession } from "@/hooks/useSession";
import {
    askNextQaPart,
    askNextQaTask,
    fetchQaTask,
    finishQaTask,
    showQaSteps,
    skipQaTask,
} from "@/services/qa";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

// Done and Skip: the question each asks, the message for an empty answer, and
// the button that sends it.
const FINISH = {
    done: {
        question: "What was hard, confusing or missing?",
        empty: "Tell us what was hard, confusing or missing.",
        submit: "Finish task",
        send: finishQaTask,
    },
    skip: {
        question: "Why are you skipping this task?",
        empty: "Tell us why you're skipping this task.",
        submit: "Skip task",
        send: skipQaTask,
    },
};

// How a part names the tester's account: "As your administrator".
const ACCOUNT_NAMES = {
    student: "student",
    professor: "professor",
    admin: "administrator",
    parent: "parent",
};

// "Thursday, 3 December", in Manila time, as the API words it.
function formatOpensOn(iso) {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Manila",
            weekday: "long",
            day: "numeric",
            month: "long",
        })
            .formatToParts(new Date(iso))
            .map((part) => [part.type, part.value]),
    );
    return `${parts.weekday}, ${parts.day} ${parts.month}`;
}

function Paragraphs({ text }) {
    return text.split("\n\n").map((paragraph, index) => (
        <p key={index} className="m-0 type-body text-foreground">
            {paragraph}
        </p>
    ));
}

function PendingLabel({ pending, idle, busy }) {
    return (
        <>
            {pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
            {pending ? busy : idle}
        </>
    );
}

// The open task's Done or Skip form. onSent(state) gets the API's new state.
function FinishForm({ kind, onSent, onCancel }) {
    const id = useId();
    const { question, empty, submit, send } = FINISH[kind];
    const [text, setText] = useState("");
    const [error, setError] = useState("");
    const action = useApiAction(send);

    async function handleSubmit(event) {
        event.preventDefault();
        if (!text.trim()) {
            setError(empty);
            return;
        }
        const result = await action.run(text.trim());
        if (result.ok) onSent(result.data);
        else if (result.error) setError(Object.values(result.error.fieldErrors)[0] ?? "");
    }

    const formError =
        action.error && Object.keys(action.error.fieldErrors).length === 0
            ? action.error.message
            : "";

    return (
        <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
            <Field data-invalid={Boolean(error)} className="gap-2">
                <FieldLabel htmlFor={id} className="text-foreground">
                    {question}
                </FieldLabel>
                <Textarea
                    id={id}
                    value={text}
                    maxLength={2000}
                    rows={4}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${id}-error` : undefined}
                    onChange={(event) => {
                        setText(event.target.value);
                        setError("");
                    }}
                />
                {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
            </Field>
            <ServerStartingNotice show={action.isSlow} className="m-0" />
            {formError && (
                <Alert variant="destructive" aria-live="assertive">
                    <AlertDescription className="text-destructive">{formError}</AlertDescription>
                </Alert>
            )}
            <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={action.pending}>
                    <PendingLabel pending={action.pending} idle={submit} busy="Sending…" />
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    onClick={onCancel}
                    disabled={action.pending}
                >
                    Cancel
                </Button>
            </div>
        </form>
    );
}

// A task done in parts: every part with its account, the current one marked,
// a note when another account is signed in, and Next part.
function TaskParts({ parts, part, onState, onConflict }) {
    const session = useSession();
    const next = useApiAction(askNextQaPart);
    const current = parts[part - 1];
    const signedInAs = session.user?.role;

    async function moveOn() {
        const result = await next.run();
        if (result.ok) onState(result.data);
        else if (result.error?.status === 409) onConflict();
    }

    return (
        <section className="flex flex-col gap-2" aria-label="Parts">
            <h4 className="m-0 type-small font-semibold text-foreground">
                Part {part} of {parts.length}
            </h4>
            <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 type-body text-foreground">
                {parts.map((item, index) => (
                    <li
                        key={index}
                        aria-current={index === part - 1 ? "step" : undefined}
                        className={index < part - 1 ? "text-muted-foreground" : undefined}
                    >
                        <span className="font-semibold">
                            As your {ACCOUNT_NAMES[item.role]}
                            {index < part - 1 ? " (done)" : ""}:
                        </span>{" "}
                        {item.text}
                    </li>
                ))}
            </ol>
            {signedInAs && signedInAs !== current.role && (
                <p className="m-0 type-small text-muted-foreground">
                    This part needs your {ACCOUNT_NAMES[current.role]} account. You're signed in as
                    your {ACCOUNT_NAMES[signedInAs]}.
                </p>
            )}
            {part < parts.length && (
                <div className="flex flex-col gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        className="self-start"
                        onClick={moveOn}
                        disabled={next.pending}
                    >
                        <PendingLabel pending={next.pending} idle="Next part" busy="Moving on…" />
                    </Button>
                    <ServerStartingNotice show={next.isSlow} className="m-0" />
                    {next.error && next.error.status !== 409 && (
                        <p role="alert" className="m-0 type-small text-destructive">
                            {next.error.message}
                        </p>
                    )}
                </div>
            )}
        </section>
    );
}

function OpenTask({ task, onState, onConflict }) {
    // null, "done" or "skip": the form being filled in.
    const [finishing, setFinishing] = useState(null);
    const steps = useApiAction(showQaSteps);

    async function revealSteps() {
        const result = await steps.run();
        if (result.ok) onState(result.data);
        else if (result.error?.status === 409) onConflict();
    }

    return (
        <article className="flex flex-col gap-4" aria-labelledby="qa-task-title">
            <header className="flex flex-col gap-1">
                <p className="m-0 type-caption text-muted-foreground">{task.key}</p>
                <h3 id="qa-task-title" className="m-0 type-card-title text-foreground">
                    {task.title}
                </h3>
            </header>
            <section className="flex flex-col gap-2" aria-label="Goal">
                <h4 className="m-0 type-small font-semibold text-foreground">Goal</h4>
                <Paragraphs text={task.goal} />
            </section>
            <p className="m-0 type-small text-muted-foreground">
                Use your accounts: {task.roles.join(", ")}
            </p>
            {task.parts && (
                <TaskParts
                    parts={task.parts}
                    part={task.part}
                    onState={onState}
                    onConflict={onConflict}
                />
            )}

            {task.stepsShown ? (
                <section className="flex flex-col gap-2" aria-label="Steps">
                    <h4 className="m-0 type-small font-semibold text-foreground">Steps</h4>
                    <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 type-body text-foreground">
                        {task.steps.map((step, index) => (
                            <li key={index}>{step}</li>
                        ))}
                    </ol>
                </section>
            ) : (
                <div className="flex flex-col gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        className="self-start"
                        onClick={revealSteps}
                        disabled={steps.pending}
                    >
                        <PendingLabel pending={steps.pending} idle="Show steps" busy="Loading…" />
                    </Button>
                    <ServerStartingNotice show={steps.isSlow} className="m-0" />
                    {steps.error && steps.error.status !== 409 && (
                        <p role="alert" className="m-0 type-small text-destructive">
                            {steps.error.message}
                        </p>
                    )}
                </div>
            )}

            {finishing ? (
                <FinishForm
                    key={finishing}
                    kind={finishing}
                    onSent={(state) => {
                        setFinishing(null);
                        onState(state);
                    }}
                    onCancel={() => setFinishing(null)}
                />
            ) : (
                <div className="flex flex-wrap gap-2">
                    <Button type="button" onClick={() => setFinishing("done")}>
                        Done
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setFinishing("skip")}>
                        Skip
                    </Button>
                </div>
            )}
        </article>
    );
}

function NoTask({ remaining, opensAt, onState, onConflict }) {
    const next = useApiAction(askNextQaTask);

    if (remaining === 0) {
        return (
            <p className="m-0 type-body text-foreground">You've finished every task. Thank you!</p>
        );
    }
    if (opensAt) {
        return (
            <p className="m-0 type-body text-foreground">
                Your next task opens on {formatOpensOn(opensAt)}, the day after your last one, as in
                a real term.
            </p>
        );
    }

    async function askNext() {
        const result = await next.run();
        if (result.ok) onState(result.data);
        else if (result.error?.status === 409) onConflict();
    }

    return (
        <div className="flex flex-col gap-3">
            <p className="m-0 type-body text-foreground">
                Ask for your next task when you're ready.
            </p>
            <Button type="button" className="self-start" onClick={askNext} disabled={next.pending}>
                <PendingLabel pending={next.pending} idle="Next task" busy="Opening…" />
            </Button>
            <ServerStartingNotice show={next.isSlow} className="m-0" />
            {next.error && next.error.status !== 409 && (
                <p role="alert" className="m-0 type-small text-destructive">
                    {next.error.message}
                </p>
            )}
        </div>
    );
}

export function QaTaskPanel() {
    const read = useApiData(["qa-task"], (signal) => fetchQaTask({ signal }), { live: false });
    const state = read.data;

    // Not a QA tester's account (or not the test site): no panel at all.
    if (read.error?.response?.status === 404) return null;
    // Nothing shows until the API says this is a tester's account.
    if (!state && !read.error) return null;

    let body;
    if (read.error && !state) {
        body = <LoadError what="Your QA task" error={read.error} onRetry={read.reload} />;
    } else if (state.task) {
        body = (
            <OpenTask
                key={state.task.key}
                task={state.task}
                onState={read.setData}
                onConflict={read.reload}
            />
        );
    } else {
        body = (
            <NoTask
                remaining={state.remaining}
                opensAt={state.opensAt}
                onState={read.setData}
                onConflict={read.reload}
            />
        );
    }

    return (
        <Sheet>
            {/* On phones an icon, so the header's title keeps its room; the name stays "QA task". */}
            <SheetTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        className="max-md:size-11 max-md:px-0"
                    />
                }
            >
                <ClipboardList data-icon="inline-start" aria-hidden="true" />
                <span className="max-md:sr-only">QA task</span>
            </SheetTrigger>
            <SheetContent>
                <SheetHeader className="pr-12">
                    <SheetTitle>QA task</SheetTitle>
                    <SheetDescription>
                        {state
                            ? `${state.remaining} ${state.remaining === 1 ? "task" : "tasks"} left`
                            : "Your current test task"}
                    </SheetDescription>
                </SheetHeader>
                <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-6">{body}</div>
            </SheetContent>
        </Sheet>
    );
}
