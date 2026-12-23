// Checking and saving a student's own scores in one term (F8), for Current
// Term Records and Simple view's subject (F29).
//
// A score shows as soon as it's committed and is then saved; if the API says no
// (422, or 403 once the subject has closed) it goes back, and if the API can't
// be reached it stays, with a retry.
import { useState } from "react";
import { toTaskList, updateTermTasks, withStudentScore } from "@/lib/grades";
import { validateScore } from "@/lib/scores";
import { describeApiError } from "@/services/apiErrors";
import { saveScore } from "@/services/enrolments";
import { hasOfficialScore } from "../lib/taskText";

// enrolment: the subject. termKey: the term the tasks are in.
// onEnrolmentChange(update): changes the page's copy, so the grade follows at
// once. onRefused(): the subject has just closed (403).
// saveTaskScore and retry resolve to true only when the API saved the score.
export function useScoreSaver({ enrolment, termKey, onEnrolmentChange, onRefused }) {
    const [saveError, setSaveError] = useState("");
    const [invalidScoreId, setInvalidScoreId] = useState("");
    // Score saves on their way, and the last one that couldn't reach the API.
    const [savingScores, setSavingScores] = useState(0);
    const [unsavedScore, setUnsavedScore] = useState(null);

    const findTask = (criterionId, taskId) =>
        toTaskList(enrolment?.grades?.[termKey]?.[criterionId]).find((task) => task.id === taskId);

    function replaceTask(criterionId, taskId, task) {
        onEnrolmentChange((record) =>
            updateTermTasks(record, termKey, criterionId, (tasks) =>
                tasks.map((item) => (item.id === taskId ? task : item)),
            ),
        );
    }

    // Checks a typed score. Shows the problem and returns false if it is not
    // valid, so the keystroke is rejected (or the save is skipped).
    function checkScore(criterionId, taskId, value) {
        const selectedAssessment = findTask(criterionId, taskId);
        const scoreId = `${criterionId}-${taskId}`;

        if (hasOfficialScore(selectedAssessment)) {
            setInvalidScoreId(scoreId);
            setSaveError("This score is locked because it was recorded by a professor.");
            return false;
        }

        const check = validateScore(value, selectedAssessment?.maxScore);
        if (!check.ok) {
            setInvalidScoreId(scoreId);
            setSaveError(`Enter a score between 0 and ${check.maxScore}.`);
            return false;
        }

        setInvalidScoreId("");
        setSaveError("");
        return true;
    }

    // Saves a score. Called by DraftInput when the box loses focus (or on
    // Enter), not on every keystroke, so the grade and the target
    // celebration only update once the student has finished typing.
    async function saveTaskScore(criterionId, taskId, text) {
        if (!checkScore(criterionId, taskId, text)) return false;
        const saved = findTask(criterionId, taskId);
        replaceTask(criterionId, taskId, withStudentScore(saved, text));
        setUnsavedScore(null);
        setSavingScores((count) => count + 1);
        try {
            replaceTask(criterionId, taskId, await saveScore(enrolment.id, taskId, text));
            return true;
        } catch (failure) {
            const problem = describeApiError(failure);
            if (!problem) return false;
            setInvalidScoreId(`${criterionId}-${taskId}`);
            if (problem.status === 422 || problem.status === 403) {
                // The API said no: back to the saved score, with its reason.
                replaceTask(criterionId, taskId, saved);
                setSaveError(problem.fieldErrors.studentReportedScore ?? problem.message);
                if (problem.status === 403) onRefused?.();
            } else {
                setSaveError(problem.message);
                if (problem.canRetry) setUnsavedScore({ criterionId, taskId, text });
            }
            return false;
        } finally {
            setSavingScores((count) => count - 1);
        }
    }

    return {
        saveError,
        invalidScoreId,
        savingScores,
        unsavedScore,
        checkScore,
        saveTaskScore,
        retry: async () =>
            unsavedScore
                ? saveTaskScore(unsavedScore.criterionId, unsavedScore.taskId, unsavedScore.text)
                : false,
        clearError: () => setSaveError(""),
    };
}
