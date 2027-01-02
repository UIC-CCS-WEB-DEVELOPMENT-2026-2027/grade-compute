// Moves the targets that follow the goal for their course, once a term of it
// became final (F2a, F9, T-JM-214). The API doesn't compute grades, so this
// happens the next time the student opens the app. A target that couldn't be
// saved is tried again from the next page.
import { useEffect, useRef } from "react";
import { getTargetMoves } from "@/lib/courseGoal";
import { updateTermPlan } from "@/services/enrolments";
import { getNewestFinals } from "../lib/goalUpdate";
import { useGoalSubjects } from "./useGoalSubjects";

export function useTargetMoves(updates) {
    const subjects = useGoalSubjects(updates);
    const sent = useRef(new Set());

    useEffect(() => {
        if (!updates || !subjects) return;
        for (const [enrolmentId, final] of getNewestFinals(updates)) {
            const enrolment = subjects.find(({ id }) => id === enrolmentId);
            for (const { term, fields } of getTargetMoves(enrolment, final)) {
                const key = `${enrolmentId} ${final.changeId} ${term}`;
                if (sent.current.has(key)) continue;
                sent.current.add(key);
                updateTermPlan(enrolmentId, term, fields).catch(() => {});
            }
        }
    }, [updates, subjects]);
}
