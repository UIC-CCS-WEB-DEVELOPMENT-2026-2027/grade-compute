// The sandbox page's copy of a subject with the targets that the bell moves for
// a term that became final (useTargetMoves): the page reads its subject once,
// so it wouldn't see them (F9, T-JM-214).
import { useEffect } from "react";
import { applyTargetMoves, getTargetMoves } from "@/lib/courseGoal";
import { getNewestFinals } from "../lib/goalUpdate";
import { useUpdates } from "./useUpdates";

// read: the page's enrolment, from useApiData.
export function useMovedTargets({ data: enrolment, setData }) {
    const updates = useUpdates().data?.updates;

    useEffect(() => {
        const final = updates && getNewestFinals(updates).get(enrolment?.id);
        if (!final || getTargetMoves(enrolment, final).length === 0) return;
        setData((current) => applyTargetMoves(current, getTargetMoves(current, final)));
    }, [enrolment, updates, setData]);
}
