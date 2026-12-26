// "Ask about this score" (F28, T-JM-123): the student tells their professor
// what to check about one score, with their own score if they want and up to
// three photos or PDFs. Photos are made smaller here first. If sending fails,
// everything typed and chosen stays.
import { useId, useState } from "react";
import { PaperclipIcon, SendIcon, XIcon } from "lucide-react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useApiAction } from "@/hooks/useApiAction";
import { useSimpleView } from "@/hooks/useSimpleView";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { countedOwnScore } from "@/lib/scores";
import { cn } from "@/lib/utils";
import { askAboutScore } from "@/services/questions";
import { shrinkEvidence } from "../lib/shrinkEvidence";

const MAX_DETAILS = 1000;
const MAX_FILES = 3;
const FILE_MESSAGES = {
    unreadable: "This photo can't be opened. Save it as a JPG or PNG and try again.",
    "not-allowed": "Use a JPG, PNG or PDF of up to 1 MB.",
    "too-many": `You can add up to ${MAX_FILES} files.`,
};

// Two files can have the same name, so each gets its own key.
let nextFileKey = 0;

// task: one of the professor's. name: what its row calls it. finalFocus: what
// takes the focus when the dialog closes. onRefused(): the class's grades were
// finalized meanwhile. onClose().
export function AskAboutScoreDialog({ enrolmentId, task, name, finalFocus, onRefused, onClose }) {
    const id = useId();
    const isSimple = useSimpleView();
    const teacher = useTeacherWord();
    const [details, setDetails] = useState("");
    const [missing, setMissing] = useState(false);
    const [includeScore, setIncludeScore] = useState(true);
    const [files, setFiles] = useState([]);
    const [reading, setReading] = useState(false);
    const [fileProblem, setFileProblem] = useState(null);
    const send = useApiAction((values) => askAboutScore(enrolmentId, task.id, values));
    // One above the task's maximum can't be included (T-JM-165).
    const hasScore = countedOwnScore(task) !== null;
    const { error } = send;
    const detailsError = missing
        ? `Tell your ${teacher} what to check.`
        : error?.fieldErrors.details;
    const fileError = fileProblem ? FILE_MESSAGES[fileProblem] : error?.fieldErrors.files;
    const otherError =
        error && !error.fieldErrors.details && !error.fieldErrors.files
            ? error.status === 409
                ? (error.apiMessage ?? error.message)
                : (error.fieldErrors.includeScore ?? error.message)
            : null;

    async function addFiles(event) {
        const chosen = [...event.target.files];
        // So the same file can be chosen again after it's removed.
        event.target.value = "";
        if (!chosen.length) return;
        send.clearError();
        setReading(true);
        const room = MAX_FILES - files.length;
        const results = [];
        for (const file of chosen.slice(0, room)) results.push(await shrinkEvidence(file));
        const added = results.filter((result) => result.ok);
        setFiles((current) => [
            ...current,
            ...added.map((file) => ({ ...file, key: (nextFileKey += 1) })),
        ]);
        setFileProblem(
            results.find((result) => !result.ok)?.reason ??
                (chosen.length > room ? "too-many" : null),
        );
        setReading(false);
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (reading || send.pending) return;
        const text = details.trim();
        setMissing(!text);
        if (!text) {
            event.currentTarget.elements.namedItem("details").focus();
            return;
        }
        const result = await send.run({
            details: text,
            includeScore: hasScore && includeScore,
            files: files.map(({ name: fileName, dataUrl }) => ({ name: fileName, dataUrl })),
        });
        if (result.ok) onClose();
        else if (result.error?.status === 403) onRefused?.();
    }

    return (
        <Dialog open onOpenChange={(open) => !open && !send.pending && onClose()}>
            <DialogContent
                className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
                finalFocus={finalFocus}
            >
                <DialogHeader className="pr-10">
                    <DialogTitle className="wrap-anywhere">Ask about {name}</DialogTitle>
                    <DialogDescription>
                        Your {teacher} gets your question. Nobody else can see it.
                    </DialogDescription>
                </DialogHeader>
                <form className="contents" onSubmit={handleSubmit} noValidate>
                    <FieldGroup>
                        <Field data-invalid={Boolean(detailsError)}>
                            <FieldLabel htmlFor={`${id}-details`}>Details</FieldLabel>
                            <Textarea
                                id={`${id}-details`}
                                name="details"
                                maxLength={MAX_DETAILS}
                                value={details}
                                className="min-h-24"
                                aria-invalid={Boolean(detailsError)}
                                aria-describedby={
                                    detailsError
                                        ? `${id}-details-error ${id}-details-help`
                                        : `${id}-details-help`
                                }
                                onChange={(event) => {
                                    setDetails(event.target.value);
                                    setMissing(false);
                                    send.clearError();
                                }}
                            />
                            <FieldDescription id={`${id}-details-help`}>
                                Say what to check, such as the item and why. Up to {MAX_DETAILS}{" "}
                                characters.
                            </FieldDescription>
                            {detailsError && (
                                <FieldError id={`${id}-details-error`}>{detailsError}</FieldError>
                            )}
                        </Field>

                        {hasScore && (
                            <Field orientation="horizontal">
                                <FieldContent>
                                    <FieldLabel htmlFor={`${id}-score`}>
                                        {`Include my score (${task.studentReportedScore}/${task.maxScore})`}
                                    </FieldLabel>
                                    <FieldDescription id={`${id}-score-help`}>
                                        {includeScore
                                            ? `Your ${teacher} sees the score you entered.`
                                            : `Your ${teacher} won't know you entered one.`}
                                    </FieldDescription>
                                </FieldContent>
                                <Switch
                                    id={`${id}-score`}
                                    checked={includeScore}
                                    onCheckedChange={setIncludeScore}
                                    aria-describedby={`${id}-score-help`}
                                    className="tap:after:-inset-y-3.5"
                                />
                            </Field>
                        )}

                        <Field data-invalid={Boolean(fileError)}>
                            <span className="type-small font-semibold" id={`${id}-files`}>
                                Evidence (optional)
                            </span>
                            <FieldDescription id={`${id}-files-help`}>
                                Check that the photo shows only your own work. Cover other
                                students&apos; names or scores.
                            </FieldDescription>
                            {files.length > 0 && (
                                <ul
                                    aria-labelledby={`${id}-files`}
                                    className="m-0 flex list-none flex-col gap-2 p-0"
                                >
                                    {files.map((file) => (
                                        <li
                                            key={file.key}
                                            className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border py-1 pr-1 pl-3"
                                        >
                                            <span className="min-w-0 truncate type-small text-foreground">
                                                {file.name}
                                            </span>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-sm"
                                                className="text-foreground"
                                                aria-label={`Remove ${file.name}`}
                                                disabled={send.pending}
                                                onClick={() => {
                                                    setFiles((current) =>
                                                        current.filter(
                                                            ({ key }) => key !== file.key,
                                                        ),
                                                    );
                                                    setFileProblem(null);
                                                    send.clearError();
                                                }}
                                            >
                                                <XIcon aria-hidden="true" />
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {files.length < MAX_FILES && (
                                // A real file input fills the button, as for the profile photo.
                                <label
                                    className={cn(
                                        buttonVariants({ variant: "outline" }),
                                        // Only the message turns red when a file is refused.
                                        "relative cursor-pointer overflow-hidden text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring",
                                    )}
                                >
                                    <input
                                        type="file"
                                        multiple
                                        accept="image/jpeg,image/png,application/pdf"
                                        aria-label="Add a photo or PDF"
                                        aria-describedby={
                                            fileError
                                                ? `${id}-files-error ${id}-files-help`
                                                : `${id}-files-help`
                                        }
                                        disabled={reading || send.pending}
                                        onChange={addFiles}
                                        className="absolute inset-0 cursor-pointer opacity-0"
                                    />
                                    {reading ? (
                                        <Spinner data-icon="inline-start" aria-hidden="true" />
                                    ) : (
                                        <PaperclipIcon
                                            data-icon="inline-start"
                                            aria-hidden="true"
                                        />
                                    )}
                                    {reading ? "Getting it ready…" : "Add a photo or PDF"}
                                </label>
                            )}
                            <FieldDescription>
                                Up to {MAX_FILES} files: JPG, PNG or PDF, up to 1 MB each.
                            </FieldDescription>
                            {fileError && (
                                <FieldError id={`${id}-files-error`}>{fileError}</FieldError>
                            )}
                        </Field>
                    </FieldGroup>
                    {otherError && (
                        <p role="alert" className="m-0 type-small text-destructive">
                            {otherError}
                        </p>
                    )}
                    <ServerStartingNotice show={send.isSlow} className="m-0" />
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={send.pending}
                            onClick={onClose}
                        >
                            {isSimple && <XIcon data-icon="inline-start" aria-hidden="true" />}
                            Cancel
                        </Button>
                        <Button type="submit" disabled={send.pending || reading}>
                            {send.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {isSimple && !send.pending && (
                                <SendIcon data-icon="inline-start" aria-hidden="true" />
                            )}
                            {send.pending ? "Sending…" : "Send question"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
