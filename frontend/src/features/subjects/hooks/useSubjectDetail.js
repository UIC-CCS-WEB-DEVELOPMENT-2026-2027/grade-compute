// Everything Subject Detail needs apart from its markup:
// - the selected term, kept in the URL (?term=midterm) so the sandbox can
//   link back to the same term;
// - ?task=<id> (from a Dashboard chart click): scroll to that task once;
// - the enrolment from the API (GET /api/enrolments/{id}): its class,
//   professor, grades and target, and whether it is loading, missing (404)
//   or couldn't be loaded;
// - saving the target typed in the target box (PATCH .../terms/{term});
// - the target-reached celebration: the message, its 6-second close and
//   the audio (lib/celebration.js decides when it fires). Once a term is
//   released only its official grade can reach the target (F27).
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { useLatestTerm } from "@/hooks/useLatestTerm";
import { getAchievement, getCelebrationMessage } from "@/lib/celebration";
import { focusTaskRow } from "@/lib/dom/focusTask";
import {
    calculateOfficialGrade,
    calculateUnofficialGrade,
    getOfficialAssessments,
} from "@/lib/grades";
import { canPlan, getClosedMessage, showsExpected } from "@/lib/gradeStatus";
import { getSubjectDetailTarget, parseTargetInput, setTermTarget } from "@/lib/targets";
import { getClassTerms, getTermLabel, toTermKey } from "@/lib/terms";
import { fetchEnrolment, updateTermPlan } from "@/services/enrolments";

// openLatest: without ?term=, open on the last term that has a score (F7,
// F29), not the first. celebrationMessages: the screen's own words
// (lib/celebration.js).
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
    const latestTerm = useLatestTerm(openLatest ? enrolment : null, terms);
    const termKey = toTermKey(searchParams.get("term") ?? latestTerm, terms);
    // For the screen only: grades and targets are stored under the key.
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

        const currentTarget = getSubjectDetailTarget(currentRecord, termKey);
        const officialGrade = calculateOfficialGrade(currentRecord, termKey, currentRule);
        const expectedGrade = showsExpected(currentRecord, termKey)
            ? calculateUnofficialGrade(currentRecord, termKey, currentRule)
            : null;
        const achievement = getAchievement(officialGrade, expectedGrade, currentTarget);
        // Another rule isn't an achievement, so it starts again there (T-JM-191).
        const key = `${subjectId}:${termKey}:${currentRule?.id}`;
        const previous = previousAchievement.current;

        const message = getCelebrationMessage(
            previous?.key === key ? previous : null,
            achievement,
            celebrationMessages,
        );
        if (message) setCelebration(message);

        previousAchievement.current = { key, ...achievement };
    }, [enrolment, subjectId, termKey, celebrationMessages]);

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

    const officialTasks = found ? getOfficialAssessments(enrolment.grades?.[termKey]) : [];
    const officialAverage = found
        ? calculateOfficialGrade(enrolment, termKey, enrolment.rule)
        : null;
    const expectedAverage = found
        ? calculateUnofficialGrade(enrolment, termKey, enrolment.rule)
        : null;
    const targetGrade = found ? getSubjectDetailTarget(enrolment, termKey) : null;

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
        enrolmentRead.setData((record) => setTermTarget(record, termKey, nextGrade));
        setTargetGradeError("");
        const result = await targetSave.run(termKey, nextGrade);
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
        // The chosen term's (T-JM-210); changing the rule is the whole subject's.
        isReleased: found && !showsExpected(enrolment, termKey),
        closedMessage: found ? getClosedMessage(enrolment, termKey) : null,
        canPlan: found && canPlan(enrolment, termKey),
        canChangeRule:
            found && !classItem.isProfessorsClass && getClosedMessage(enrolment) === null,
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
