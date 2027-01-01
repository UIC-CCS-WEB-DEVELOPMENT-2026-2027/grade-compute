// Joining a professor's class once the student sees it (F4, spec/api.md §5.3),
// with its code or by accepting an invitation: which of their own subjects to
// link, what happens to each of its tasks, and the join itself. FoundClass
// shows it.
import { useState } from "react";
import { useApiAction } from "@/hooks/useApiAction";
import { getClassTerms } from "@/lib/terms";
import {
    CHOOSE_FIRST,
    getOutcomesMessage,
    getStartingOutcomes,
    getSuggestedSubject,
    hasUnanswered,
    toOutcomePayload,
} from "../lib/linkPreview";

const NO_SUBJECT = "Choose the subject to link.";

// Whether the student links a subject, before they choose: the suggested one.
function startingAnswer(ownSubjects) {
    return { choice: getSuggestedSubject(ownSubjects) ? "suggested" : "none", otherId: null };
}

// read(key): the class a code or an invitation (key) opens. send(key, link):
// joins it; link: { linkEnrolmentId, outcomes }, or nothing. onJoined(enrolment).
// onRefused(error): true when the caller shows the refusal itself.
export function useJoinClass({ read, send, onJoined, onRefused }) {
    // The class, once found: { key, ...the preview }.
    const [found, setFound] = useState(null);
    // Which own subject to link: { choice: "suggested", "other" or "none", otherId }.
    const [answer, setAnswer] = useState({ choice: "none", otherId: null });
    const [answerError, setAnswerError] = useState("");
    // The outcomes the student changed, by the own subject's enrolment.
    const [edited, setEdited] = useState({});
    // Raised each time the student joins with a task still unanswered.
    const [missingRequest, setMissingRequest] = useState(0);
    const [error, setError] = useState("");
    const preview = useApiAction(read);
    const join = useApiAction(send);
    const pending = preview.pending || join.pending;

    function show(next) {
        setFound(next);
        setAnswer(startingAnswer(next.ownSubjects));
        setAnswerError("");
        setEdited({});
        setMissingRequest(0);
    }

    function refuse(refusal) {
        if (!refusal) return;
        if (onRefused?.(refusal)) setFound(null);
        else setError(refusal.message);
    }

    async function find(key) {
        if (pending) return;
        setError("");
        const result = await preview.run(key);
        if (result.ok) show({ key, ...result.data });
        else refuse(result.error);
    }

    const ownSubjects = found?.ownSubjects ?? [];
    const suggested = getSuggestedSubject(ownSubjects);
    const mustLink = suggested?.reason === "code";
    let linked = null;
    if (mustLink || answer.choice === "suggested") linked = suggested;
    else if (answer.choice === "other") {
        linked = ownSubjects.find((own) => own.enrolmentId === answer.otherId) ?? null;
    }
    const outcomes =
        linked &&
        (edited[linked.enrolmentId] ??
            getStartingOutcomes(linked, getClassTerms(found.gradingPeriods)));
    const isMissing = Boolean(outcomes) && hasUnanswered(outcomes);

    async function joinFound() {
        if (pending || !found) return;
        setError("");
        if (answer.choice === "other" && !linked) {
            setAnswerError(NO_SUBJECT);
            return;
        }
        if (isMissing) {
            setMissingRequest((count) => count + 1);
            return;
        }
        const { key } = found;
        const link = linked && {
            linkEnrolmentId: linked.enrolmentId,
            outcomes: toOutcomePayload(outcomes),
        };
        const result = await join.run(key, link ?? undefined);
        if (result.ok) {
            onJoined?.(result.data);
            return;
        }
        const changed = getOutcomesMessage(result.error);
        if (!changed) {
            refuse(result.error);
            return;
        }
        // The tasks changed: show the link as it is now, to look at again.
        const again = await preview.run(key);
        if (again.ok) {
            show({ key, ...again.data });
            setError(changed);
        } else {
            setFound(null);
            refuse(again.error);
        }
    }

    return {
        found,
        find,
        join: joinFound,
        reset: () => {
            setFound(null);
            setError("");
        },
        error: error || (missingRequest > 0 && isMissing ? CHOOSE_FIRST : ""),
        pending,
        isFinding: preview.pending,
        isJoining: join.pending,
        isSlow: preview.isSlow || join.isSlow,
        suggested,
        mustLink,
        linked,
        links: Boolean(linked) || answer.choice === "other",
        outcomes,
        missingRequest,
        answer,
        answerError,
        chooseSubject: (next) => {
            setAnswer(next);
            setAnswerError("");
            setError("");
            setMissingRequest(0);
        },
        chooseOutcome: (ownTaskId, outcome) =>
            setEdited({
                ...edited,
                [linked.enrolmentId]: { ...outcomes, [ownTaskId]: outcome },
            }),
    };
}
