// Everything Subject Detail needs apart from its markup:
// - the selected term, kept in the URL (?term=midterm) so the sandbox can
//   link back to the same term;
// - ?task=<id> (from a Dashboard chart click): scroll to that task once;
// - the enrolment from the API (GET /api/enrolments/{id}): its class,
//   professor, grades and target, and whether it is loading, missing (404)
//   or couldn't be loaded;
// - saving the target typed in the target box (PATCH .../terms/{term});
// - the target-reached celebration: the message, its 6-second close and
//   the audio (lib/celebration.js decides when it fires). Once the final
//   grades are released only the official grade can reach the target (F27).
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { getAchievement, getCelebrationMessage } from "@/lib/celebration";
import { focusTaskRow } from "@/lib/dom/focusTask";
import {
    calculateOfficialGrade,
    calculateUnofficialGrade,
    getOfficialAssessments,
} from "@/lib/grades";
import { canPlan, getClosedMessage, showsExpected } from "@/lib/gradeStatus";
import { getLatestTermKey } from "@/lib/simpleView";
import { getSubjectDetailTarget, parseTargetInput, setTermTarget } from "@/lib/targets";
import { getClassTerms, getTermLabel, toTermKey } from "@/lib/terms";
import { fetchEnrolment, updateTermPlan } from "@/services/enrolments";

// openLatest: without ?term=, open on the last term that has a score, as
// Simple view does (F29), not the first. celebrationMessages: the screen's own
// words (lib/celebration.js).
export function useSubjectDetail(subjectId, { openLatest = false, celebrationMessages } = {}) {
    const [searchParams, setSearchParams] = useSearchParams();
    const focusTaskId = searchParams.get("task");
    const [celebration, setCelebration] = useState("");
    const [targetGradeError, setTargetGradeError] = useState("");
    const enrolmentId = Number(subjectId);
    const validId = Number.isInteger(enrolmentId) && enrolmentId > 0;
    const enrolmentRead = useApiData(validId ? ["enrolment", enrolmentId] : null, (signal) =>
        fetchEnrolment(enrolmentId, { signal }),
    );
    const enrolment = enrolmentRead.data;
    // The class's own terms (T-JM-68): one period, or Term 1 to Term 3.
    const terms = getClassTerms(enrolment?.class?.gradingPeriods);
    // Chosen once for a subject, so a saved or cleared score doesn't move the
    // page to another term.
    const [openedOn, setOpenedOn] = useState(null);
    if (openLatest && enrolment && openedOn?.id !== enrolment.id) {
        setOpenedOn({ id: enrolment.id, termKey: getLatestTermKey(enrolment, terms) });
    }
    const termKey = toTermKey(searchParams.get("term") ?? openedOn?.termKey, terms);
    const term = getTermLabel(termKey, terms);
    const targetSave = useApiAction((termKey, desiredFinalGrade) =>
        updateTermPlan(enrolmentId, termKey, { desiredFinalGrade }),
    );
    const previousAchievement = useRef(null);
    const celebrationAudioRef = useRef(null);

    useEffect(() => {
        const currentRecord = enrolment;
        const currentRule = enrolment?.rule;
        if (!currentRecord) return;

        const currentTerm = term.toLowerCase();
        const currentTarget = getSubjectDetailTarget(currentRecord, currentTerm);
        const officialGrade = calculateOfficialGrade(currentRecord, term, currentRule);
        const expectedGrade = showsExpected(currentRecord)
            ? calculateUnofficialGrade(currentRecord, term, currentRule)
            : null;
        const achievement = getAchievement(officialGrade, expectedGrade, currentTarget);
        const key = `${subjectId}:${currentTerm}`;
        const previous = previousAchievement.current;

        const message = getCelebrationMessage(
            previous?.key === key ? previous : null,
            achievement,
            celebrationMessages,
        );
        if (message) setCelebration(message);

        previousAchievement.current = { key, ...achievement };
    }, [enrolment, subjectId, term, celebrationMessages]);

    // The rows are there only once the subject has loaded, so ?task= waits for it.
    const isLoaded = Boolean(enrolment);
    useEffect(() => {
        if (!focusTaskId || !isLoaded) return;
        focusTaskRow(focusTaskId);
        setSearchParams(
            (params) => {
                const next = new URLSearchParams(params);
                next.delete("task");
                return next;
            },
            { replace: true },
        );
    }, [focusTaskId, isLoaded, setSearchParams]);

    useEffect(() => {
        if (!celebration) return undefined;
        const timeoutId = window.setTimeout(() => setCelebration(""), 6000);
        return () => window.clearTimeout(timeoutId);
    }, [celebration]);

    useEffect(() => {
        const audio = celebrationAudioRef.current;
        if (!audio) return undefined;

        if (!celebration) {
            audio.pause();
            audio.currentTime = 0;
            return undefined;
        }

        audio.currentTime = 0;
        audio.play().catch((error) => {
            if (error.name !== "NotAllowedError") {
                console.error("Unable to play the grade celebration audio.", error);
            }
        });

        return () => {
            audio.pause();
            audio.currentTime = 0;
        };
    }, [celebration]);

    const status = !validId
        ? "notFound"
        : enrolment
          ? "ready"
          : enrolmentRead.error
            ? enrolmentRead.error.response?.status === 404
                ? "notFound"
                : "error"
            : "loading";
    const found = status === "ready";
    const classItem = enrolment?.class;
    const professor = classItem?.professorName || "Awaiting professor assignment";

    const selectedTermKey = term.toLowerCase();
    const officialTasks = found ? getOfficialAssessments(enrolment.grades?.[selectedTermKey]) : [];
    const officialAverage = found ? calculateOfficialGrade(enrolment, term, enrolment.rule) : null;
    const expectedAverage = found
        ? calculateUnofficialGrade(enrolment, term, enrolment.rule)
        : null;
    const targetGrade = found ? getSubjectDetailTarget(enrolment, selectedTermKey) : null;

    // A change was refused because the subject has just closed (403, F27): show
    // it as it is now, and don't celebrate a score or target that wasn't saved,
    // or the grade going back to what it was.
    function handleRefused() {
        previousAchievement.current = null;
        setCelebration("");
        enrolmentRead.reload();
    }

    async function updateTargetGrade(value) {
        const nextGrade = parseTargetInput(value);
        if (nextGrade === null) {
            // The box goes back to the saved target (DraftInput), with the
            // sandbox's message.
            setTargetGradeError("Enter a target grade from 0 to 100.");
            return;
        }

        const saved = enrolment;
        enrolmentRead.setData((record) => setTermTarget(record, selectedTermKey, nextGrade));
        setTargetGradeError("");
        const result = await targetSave.run(selectedTermKey, nextGrade);
        if (result.ok || !result.error) return;
        // The API said no: back to the saved target. Otherwise keep what
        // was typed on screen, with the reason.
        if (result.error.status === 422 || result.error.status === 403) {
            enrolmentRead.setData(saved);
        }
        if (result.error.status === 403) handleRefused();
        setTargetGradeError(result.error.fieldErrors.desiredFinalGrade ?? result.error.message);
    }

    return {
        terms,
        status,
        found,
        loadError: enrolmentRead.error,
        reload: enrolmentRead.reload,
        isSlow: enrolmentRead.isSlow,
        enrolment,
        setEnrolment: enrolmentRead.setData,
        handleRefused,
        targetSaving: targetSave.pending,
        termKey,
        term,
        setTermKey: (nextTerm) => setSearchParams({ term: nextTerm }, { replace: true }),
        classItem,
        professor,
        isReleased: found && !showsExpected(enrolment),
        closedMessage: found ? getClosedMessage(enrolment) : null,
        canPlan: found && canPlan(enrolment),
        officialTasks,
        officialAverage,
        expectedAverage,
        targetGrade,
        updateTargetGrade,
        targetGradeError,
        celebration,
        closeCelebration: () => setCelebration(""),
        celebrationAudioRef,
    };
}
