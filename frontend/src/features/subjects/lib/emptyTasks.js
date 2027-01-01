// Said beside the course's official grade (F27, F29, T-JM-218) when it is low
// because tasks wait for a score.
import { toTaskList } from "@/lib/grades";
import { toNumber } from "@/lib/number";
import { getRuleSettings } from "@/lib/ruleSettings";
import { getRuleLeaves } from "@/lib/rules";

export const EMPTY_COUNTS_ZERO = "Tasks with no score count as 0.";

// Whether the official final grade counts one of the professor's tasks as 0: the
// rule counts empty tasks, and a task in one of the class's terms has no official
// score. The student's own tasks are never in that grade.
export function hasTaskCountedAsZero(enrolment, terms) {
    const { rule } = enrolment;
    if (getRuleSettings(rule).emptyTasks !== "zero") return false;
    const criteria = getRuleLeaves(rule);
    return terms.some((term) =>
        criteria.some(({ id }) =>
            toTaskList(enrolment.grades?.[term.key]?.[id]).some(
                (task) =>
                    !task.isCustomTask &&
                    toNumber(task.officialScore) === null &&
                    toNumber(task.maxScore) > 0,
            ),
        ),
    );
}
