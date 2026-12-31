// Checking and saving a student's own scores (F8), for Current Term Records
// and Simple view's subject (F29).
//
// A score shows as soon as it's committed and is then saved; if the API says no
// (422, or 403 once the subject has closed) it goes back, and if the API can't
// be reached it stays, with a retry. Each score that wasn't saved is kept until
// it is, whatever the student types, saves or opens (another term) meanwhile.
import { useRef, useState } from "react";
import { toTaskList, updateTermTasks, withStudentScore } from "@/lib/grades";
import { validateScore } from "@/lib/scores";
import { describeApiError } from "@/services/apiErrors";
import { saveScore } from "@/services/enrolments";
import { hasOfficialScore } from "../lib/taskText";

// enrolment: the subject. termKey: the term on screen; a save stays in the term
// it was started in. onEnrolmentChange(update): changes the page's copy, so the
// grade follows at once. onRefused(): the subject has just closed (403).
//
// Returns:
//   checkScore(criterionId, taskId, text)     whether a typed text can be saved
//   saveTaskScore(criterionId, taskId, text)  resolves to true only when the
//   retry(criterionId, taskId)                API saved the score
//   saveNewTaskScore(criterionId, task, text) the same, for a task that was
//                                  just added to the page's copy
//   whenSaved(criterionId, taskId)            the same, for the score as it is:
//                                  waits for its save if one is on its way
//   getProblem(criterionId, task)  { message, canRetry }, or null
//   withUnsaved(criterionId, task) the task with its score that wasn't saved,
//                                  which a new read of the subject doesn't have
//   savingScores                   how many are on their way
//   clearError()                   forgets the refused text, not the unsaved ones
export function useScoreSaver({ enrolment, termKey, onEnrolmentChange, onRefused }) {
    // The one score that was refused, by the check or by the API: { key, message }.
    const [refused, setRefused] = useState(null);
    // Scores that aren't saved, by key: { text, message, canRetry }.
    const [unsaved, setUnsaved] = useState({});
    const [savingScores, setSavingScores] = useState(0);
    // Each score's latest save until the API has it, by key: { confirmed, result }:
    // the task as the API last had it, and saveTaskScore's promise.
    const latestSaves = useRef({});

    const keyOf = (criterionId, taskId) => `${termKey}-${criterionId}-${taskId}`;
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
    function checkScore(
        criterionId,
        taskId,
        value,
        selectedAssessment = findTask(criterionId, taskId),
    ) {
        const key = keyOf(criterionId, taskId);

        if (hasOfficialScore(selectedAssessment)) {
            setRefused({
                key,
                message: "This score is locked because it was recorded by a professor.",
            });
            return false;
        }

        const check = validateScore(value, selectedAssessment?.maxScore);
        if (!check.ok) {
            setRefused({ key, message: `Enter a score between 0 and ${check.maxScore}.` });
            return false;
        }

        setRefused(null);
        return true;
    }

    // Saves a score. Called by DraftInput when the box loses focus (or on
    // Enter), not on every keystroke, so the grade and the target
    // celebration only update once the student has finished typing.
    async function saveTaskScore(criterionId, taskId, text, task = findTask(criterionId, taskId)) {
        if (!checkScore(criterionId, taskId, text, task)) return false;
        const save = {};
        save.result = send(save, criterionId, taskId, text, task);
        return save.result;
    }

    async function send(save, criterionId, taskId, text, task) {
        const key = keyOf(criterionId, taskId);
        save.confirmed = latestSaves.current[key]?.confirmed ?? task;
        latestSaves.current[key] = save;
        // A newer score for the same task makes this one's answer old.
        const isLatest = () => latestSaves.current[key] === save;

        replaceTask(criterionId, taskId, withStudentScore(task, text));
        setUnsaved((scores) => {
            const others = { ...scores };
            delete others[key];
            return others;
        });
        setSavingScores((count) => count + 1);
        try {
            const saved = await saveScore(enrolment.id, taskId, text);
            if (!isLatest()) {
                if (latestSaves.current[key]) latestSaves.current[key].confirmed = saved;
                return false;
            }
            delete latestSaves.current[key];
            replaceTask(criterionId, taskId, saved);
            return true;
        } catch (failure) {
            const problem = describeApiError(failure);
            if (!problem || !isLatest()) return false;
            if (problem.status === 422 || problem.status === 403) {
                // The API said no: back to the saved score, with its reason.
                delete latestSaves.current[key];
                replaceTask(criterionId, taskId, save.confirmed);
                setRefused({
                    key,
                    message: problem.fieldErrors.studentReportedScore ?? problem.message,
                });
                if (problem.status === 403) onRefused?.();
            } else {
                const { message, canRetry } = problem;
                setUnsaved((scores) => ({ ...scores, [key]: { text, message, canRetry } }));
            }
            return false;
        } finally {
            setSavingScores((count) => count - 1);
        }
    }

    // An official score that has come meanwhile takes the unsaved one's place.
    const unsavedOf = (criterionId, task) =>
        hasOfficialScore(task) ? undefined : unsaved[keyOf(criterionId, task.id)];

    return {
        savingScores,
        checkScore,
        saveTaskScore,
        saveNewTaskScore: (criterionId, task, text) =>
            saveTaskScore(criterionId, task.id, text, task),
        retry: async (criterionId, taskId) => {
            const score = unsaved[keyOf(criterionId, taskId)];
            return score ? saveTaskScore(criterionId, taskId, score.text) : false;
        },
        whenSaved: async (criterionId, taskId) =>
            latestSaves.current[keyOf(criterionId, taskId)]?.result ?? true,
        getProblem: (criterionId, task) =>
            refused?.key === keyOf(criterionId, task.id)
                ? { message: refused.message, canRetry: false }
                : (unsavedOf(criterionId, task) ?? null),
        withUnsaved: (criterionId, task) => {
            const score = unsavedOf(criterionId, task);
            return score ? withStudentScore(task, score.text) : task;
        },
        clearError: () => setRefused(null),
    };
}
