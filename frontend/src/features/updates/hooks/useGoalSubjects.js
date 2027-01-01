// The student's subjects, for what a term that became final means for the goal
// of its course (F2a, T-JM-214); none when no term became final lately. They are
// read after the updates and again for each new final term: the ones the sidebar
// read can be from before it. Returns the enrolments, or undefined before they
// are there.
import { useApiData } from "@/hooks/useApiData";
import { fetchEnrolments } from "@/services/enrolments";
import { getNewestFinals } from "../lib/goalUpdate";

export function useGoalSubjects(updates = []) {
    const finals = [...getNewestFinals(updates).values()].map(({ changeId }) => changeId);
    return useApiData(finals.length > 0 ? ["enrolments", "current", ...finals] : null, (signal) =>
        fetchEnrolments({}, { signal }),
    ).data;
}
