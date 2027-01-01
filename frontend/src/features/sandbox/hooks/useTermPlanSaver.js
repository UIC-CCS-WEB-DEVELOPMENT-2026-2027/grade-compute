// Saves the sandbox's changes through the API (PATCH /api/enrolments/{id}/
// terms/{term}). The sandbox changes on every keystroke, so changes are
// collected and sent together 600 ms after the last one, which keeps typing
// well inside the API's 60 requests a minute (spec/api.md §3). The API
// merges criteria and draft scores per leaf and per task, so only what
// changed is sent. Changes still waiting are sent when the page closes. The goal
// for the course waits with them (PATCH /api/enrolments/{id}).
//
// onRefused(): a save was refused (403), so the subject has closed since it was
// read.
//
// Returns { queue(term, fields), queueGoal(goal), saving, error, retry }:
//   queue   adds fields for one term: any of sandboxDesiredFinalGrade,
//           followsGoal, criteria ({leafId: {upcoming, expected}}), draftScores
//           ({taskId: text})
//   saving  a save is waiting or on its way ("Saving…")
//   error   describeApiError's answer for the last failed save, or null
//   retry   sends the failed changes again (Try again)
import { useCallback, useEffect, useRef, useState } from "react";
import { describeApiError } from "@/services/apiErrors";
import { saveCourseGoal, updateTermPlan } from "@/services/enrolments";

const SAVE_AFTER_MS = 600;
// Where the goal waits, beside the terms.
const COURSE = "course";

function mergeFields(current = {}, next) {
    const merged = { ...current, ...next };
    // A target typed after one that follows the goal doesn't follow it.
    if ("sandboxDesiredFinalGrade" in next && !("followsGoal" in next)) delete merged.followsGoal;
    if (current.criteria || next.criteria) {
        merged.criteria = { ...current.criteria };
        Object.entries(next.criteria ?? {}).forEach(([id, values]) => {
            merged.criteria[id] = { ...merged.criteria[id], ...values };
        });
    }
    if (current.draftScores || next.draftScores) {
        merged.draftScores = { ...current.draftScores, ...next.draftScores };
    }
    return merged;
}

export function useTermPlanSaver(enrolmentId, { onRefused } = {}) {
    const pending = useRef({});
    const timer = useRef(null);
    // queued: changes waiting for the pause; sending: saves on their way.
    const [state, setState] = useState({ queued: false, sending: 0, error: null });

    const flush = useCallback(async () => {
        clearTimeout(timer.current);
        timer.current = null;
        const batch = pending.current;
        pending.current = {};
        const terms = Object.keys(batch);
        if (terms.length === 0) {
            setState((current) => ({ ...current, queued: false }));
            return;
        }

        setState((current) => ({
            queued: false,
            sending: current.sending + 1,
            error: null,
        }));
        let error = null;
        let isRefused = false;
        for (const term of terms) {
            try {
                if (term === COURSE) await saveCourseGoal(enrolmentId, batch[term].courseGoal);
                else await updateTermPlan(enrolmentId, term, batch[term]);
            } catch (failure) {
                error = describeApiError(failure);
                isRefused ||= error?.status === 403;
                // Kept to send again with Try again, unless the API said no.
                if (error?.canRetry || error?.status === null) {
                    pending.current[term] = mergeFields(batch[term], pending.current[term] ?? {});
                }
            }
        }
        setState((current) => ({ ...current, sending: current.sending - 1, error }));
        if (isRefused) onRefused?.();
    }, [enrolmentId, onRefused]);

    const queue = useCallback(
        (term, fields) => {
            pending.current[term] = mergeFields(pending.current[term], fields);
            clearTimeout(timer.current);
            timer.current = setTimeout(flush, SAVE_AFTER_MS);
            setState((current) => ({ ...current, queued: true, error: null }));
        },
        [flush],
    );

    const queueGoal = useCallback((courseGoal) => queue(COURSE, { courseGoal }), [queue]);

    // Leaving the page sends what is still waiting.
    useEffect(
        () => () => {
            if (timer.current) flush();
        },
        [flush],
    );

    return {
        queue,
        queueGoal,
        saving: state.queued || state.sending > 0,
        error: state.error,
        retry: flush,
    };
}
