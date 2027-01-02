// One conflict of an import: what differs, the choices, and going on to the next
// (spec/roles/professor.md §12, "Conflicts"). With many alike, "Do the same"
// lists the others first and asks once.
import { useEffect, useId, useRef, useState } from "react";
import { MARK_LABELS, formatSessionDate } from "@/features/professor/lib/recordAttendance";
import { Button } from "@/components/ui/button";
import { ConflictChoices } from "@/features/professor/import/components/ConflictChoices";
import { ImportFooter } from "@/features/professor/import/components/ImportFooter";
import { getChoices, readDraft, toDraft } from "@/features/professor/import/lib/conflictChoices";
import {
    askAlike,
    describeAnswered,
    getAlike,
    getProgress,
} from "@/features/professor/import/lib/conflicts";
import { plural } from "@/features/professor/lib/record";

const describeAbout = (conflict, termLabel) => {
    const { type, title, detail, taskName, maxScore, tasks, count, first, heldOn } = conflict;
    const inTerm = termLabel ? ` (${termLabel})` : "";
    switch (type) {
        case "score":
        case "badScore":
            return { name: title, about: `${taskName}${inTerm}, out of ${maxScore}` };
        case "date":
            return { name: title, about: `Attendance in ${detail}, ${plural(count, "mark")}` };
        case "value": {
            const where = `${first.name} on ${formatSessionDate(first.heldOn)}`;
            return {
                name: `What does ${title} mean in this file?`,
                about:
                    count === 1
                        ? `1 cell has it, for ${where}.`
                        : `${count} cells have it, the first for ${where}.`,
            };
        }
        case "mark":
            return { name: title, about: `${formatSessionDate(heldOn)}${inTerm}` };
        default:
            return { name: title, about: [detail, tasks?.join(", ")].filter(Boolean).join(": ") };
    }
};
const describeWhy = ({ type, title, text, given, sheet, own }) => {
    switch (type) {
        case "score":
            return "Your file has a different score from the one already saved.";
        case "badScore":
            return `Your file has ${given}. CompUGrade takes whole numbers only, up to the number of items.`;
        case "date":
            return "This heading is text in your file, not a date. CompUGrade can't be sure which day it is.";
        case "value":
            return sheet && own
                ? `Class records often use ${title} for ${MARK_LABELS[sheet]}, but this class counts ${title} as ${MARK_LABELS[own]}.`
                : "CompUGrade doesn't know this mark. Your answer is for the whole file.";
        case "mark":
            return "Your file has a different mark from the one already saved.";
        default:
            return text;
    }
};

// conflict: the one on the screen. Render it with the conflict's id as its key.
// conflicts: all of them. given: the answer it had before, or null. facts:
// getScoreFacts', for a saved score. termLabel: the score's or mark's term, or "" in
// a class with one period. onResolve({ [id]: answer }), onPostpone(), onBack().
export function ConflictStep({
    conflict,
    conflicts,
    given,
    facts,
    termLabel,
    onResolve,
    onPostpone,
    onBack,
}) {
    const id = useId();
    const heading = useRef(null);
    const [draft, setDraft] = useState(() => toDraft(conflict, given));
    const [hasTried, setHasTried] = useState(false);
    const [isAsking, setIsAsking] = useState(false);
    const choices = getChoices(conflict, facts);
    const { answer, error } = readDraft(conflict, choices, draft);
    const progress = getProgress(conflicts, conflict);
    const alike = answer ? getAlike(conflicts, conflict, answer) : [];
    const { name, about } = describeAbout(conflict, termLabel);

    // The question is read out with its number, and so is what is asked next.
    useEffect(() => {
        heading.current.focus();
    }, [isAsking]);

    function goOn() {
        if (answer) onResolve({ [conflict.id]: answer });
        else setHasTried(true);
    }

    if (isAsking) {
        return (
            <>
                <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1">
                    <h3
                        ref={heading}
                        tabIndex={-1}
                        className="m-0 type-body font-semibold text-foreground outline-none"
                    >
                        {askAlike(conflict, answer, alike.length)}
                    </h3>
                    <ul className="m-0 flex list-none flex-col gap-1.5 p-0 type-small">
                        {alike.map(({ conflict: other, answer: same }) => {
                            const { title, text } = describeAnswered(other, same);
                            return (
                                <li
                                    key={other.id}
                                    className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 rounded-lg border border-border bg-muted px-4 py-2 wrap-anywhere"
                                >
                                    <span className="text-foreground">{title}</span>
                                    <span className="text-muted-foreground">{text}</span>
                                </li>
                            );
                        })}
                    </ul>
                </div>
                <ImportFooter>
                    <Button variant="outline" onClick={() => setIsAsking(false)}>
                        Not now
                    </Button>
                    <Button
                        onClick={() =>
                            onResolve({
                                [conflict.id]: answer,
                                ...Object.fromEntries(
                                    alike.map(({ conflict: other, answer: same }) => [
                                        other.id,
                                        same,
                                    ]),
                                ),
                            })
                        }
                    >
                        {alike.length === 1 ? "Yes, do the same" : `Yes, for all ${alike.length}`}
                    </Button>
                </ImportFooter>
            </>
        );
    }
    return (
        <>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1">
                <h3
                    id={`${id}-question`}
                    ref={heading}
                    tabIndex={-1}
                    className="m-0 flex flex-col gap-0.5 outline-none"
                >
                    <span className="type-small font-normal text-muted-foreground">
                        {progress.label} · Conflict {progress.number} of {progress.total} ·{" "}
                        {progress.left} left after this
                    </span>
                    <span className="type-body font-semibold wrap-anywhere text-foreground">
                        {name}
                    </span>
                    <span className="type-small font-normal wrap-anywhere text-foreground">
                        {about}
                    </span>
                </h3>
                <p className="m-0 type-small text-foreground">{describeWhy(conflict)}</p>
                <ConflictChoices
                    labelledBy={`${id}-question`}
                    choices={choices}
                    draft={draft}
                    error={hasTried ? error : ""}
                    onChange={(next) => {
                        setDraft(next);
                        setHasTried(false);
                    }}
                />
                {facts?.note && <p className="m-0 type-small text-foreground">{facts.note}</p>}
                {alike.length > 0 && (
                    <Button
                        variant="link"
                        onClick={() => setIsAsking(true)}
                        className="self-start px-0"
                    >
                        Do the same for the other {alike.length > 1 ? alike.length : "one"}…
                    </Button>
                )}
            </div>
            <ImportFooter>
                <Button variant="outline" onClick={onBack} className="sm:mr-auto">
                    Back
                </Button>
                {progress.left > 0 && (
                    <Button variant="outline" onClick={onPostpone}>
                        Decide later
                    </Button>
                )}
                <Button onClick={goOn} disabled={draft.key === null}>
                    Next
                </Button>
            </ImportFooter>
        </>
    );
}
