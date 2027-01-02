// The import's conflicts as the professor goes through them, one at a time
// (spec/roles/professor.md §12, "Conflicts"): which comes next, what can be
// chosen, which ones are alike, and what was chosen. Pure functions over
// matchFile's conflicts.
import { plural } from "@/features/professor/lib/record";
import { MARK_LABELS, formatSessionDate } from "@/features/professor/lib/recordAttendance";
import { criterionNameKey } from "@/lib/criterionNames";
import { formatList } from "@/lib/format";

// The queue goes in this order, because each answer decides what comes next.
const KINDS = ["tasks", "students", "scores", "dates", "values", "marks"];
export const KIND_LABELS = {
    tasks: "Tasks",
    students: "Students",
    scores: "Scores",
    dates: "Attendance dates",
    values: "Attendance values",
    marks: "Attendance marks",
};

const isWaiting = ({ answer }) => answer === null;
export const getWaiting = (conflicts) => conflicts.filter(isWaiting);

// The conflict to show next, or null. postponed: the ids of the ones moved to the
// end of the queue with Decide later, in that order.
export function getNextConflict(conflicts, postponed = []) {
    const waiting = getWaiting(conflicts);
    const kind = KINDS.find((each) => waiting.some((conflict) => conflict.kind === each));
    const inKind = waiting.filter((conflict) => conflict.kind === kind);
    return (
        inKind.find(({ id }) => !postponed.includes(id)) ??
        inKind.sort((a, b) => postponed.indexOf(a.id) - postponed.indexOf(b.id))[0] ??
        null
    );
}

// "Scores · Conflict 3 of 8 · 5 left after this".
export function getProgress(conflicts, { id, kind }) {
    const inKind = conflicts.filter((conflict) => conflict.kind === kind);
    const left = getWaiting(inKind).filter((conflict) => conflict.id !== id).length;
    return { label: KIND_LABELS[kind], number: inKind.length - left, total: inKind.length, left };
}

// ---------------------------------------------------------------------------
// Alike
// ---------------------------------------------------------------------------

const isFirst = ({ suggested }, value) => suggested[0]?.value === value;

// The answer another conflict has when it is treated the same way, or null when
// that says nothing about it.
function answerAlike(conflict, answer, other) {
    const { action, value } = answer;
    if (other.type !== conflict.type) return null;
    if (action !== "pick" && action !== "type") return { action };
    switch (conflict.type) {
        case "group":
            // The same heading in another term.
            return criterionNameKey(other.title) === criterionNameKey(conflict.title)
                ? answer
                : null;
        case "place":
            return isFirst(conflict, value) && other.suggested.length
                ? { action, value: other.suggested[0].value }
                : null;
        case "student":
            return isFirst(conflict, value) && other.suggested.length === 1
                ? { action, value: other.suggested[0].value }
                : null;
        case "noItems":
            return other.highest <= Number(value) ? answer : null;
        default:
            return null;
    }
}

// The other waiting conflicts "Do the same" would resolve, each with its answer:
// [{ conflict, answer }].
export function getAlike(conflicts, conflict, answer) {
    const used = new Set(answer.action === "pick" ? [answer.value] : []);
    return getWaiting(conflicts).flatMap((other) => {
        if (other.id === conflict.id) return [];
        const same = answerAlike(conflict, answer, other);
        if (!same) return [];
        // One student, or one task, can't be chosen twice.
        if (same.action === "pick" && conflict.type !== "group") {
            if (used.has(same.value)) return [];
            used.add(same.value);
        }
        return [{ conflict: other, answer: same }];
    });
}

// What "Do the same" asks. count: how many others.
export function askAlike({ type }, { action, value }, count) {
    const these = count === 1 ? "this one" : `these ${count}`;
    if (action === "leave") return `Leave ${these} out too?`;
    if (action === "new") return `Add ${these} as ${count === 1 ? "a new task" : "new tasks"} too?`;
    if (type === "score") {
        return action === "keep"
            ? `Keep the saved score for ${these}?`
            : `Use your file's score for ${these}?`;
    }
    if (type === "mark") {
        return action === "keep"
            ? `Keep the saved mark for ${these}?`
            : `Use your file's mark for ${these}?`;
    }
    if (type === "items") {
        return action === "keep"
            ? `Keep your class's number of items for ${these}?`
            : `Use your file's number of items for ${these}?`;
    }
    if (type === "noItems") return `Use ${value} items for ${these} too?`;
    if (type === "student") return `Choose the suggested student for ${these}?`;
    if (type === "place") return `Choose the suggested task for ${these}?`;
    return `Choose the same criterion for ${these}?`;
}

function nameOf({ type, suggested = [], others = [] }, value) {
    const { name, detail } = [...suggested, ...others].find((option) => option.value === value);
    return type === "student" && detail ? `${name} (${detail})` : name;
}

// One line about a conflict and what an answer does with it, for the lists:
// { title, text }.
export function describeAnswered(conflict, { action, value }) {
    const { type, title, taskName, detail, heldOn } = conflict;
    const [saved, given] =
        type === "mark"
            ? [MARK_LABELS[conflict.saved], MARK_LABELS[conflict.given]]
            : [conflict.saved, conflict.given];
    if (type === "value") {
        return { title, text: action === "leave" ? "Leave these cells out" : MARK_LABELS[value] };
    }
    if (type === "date" && action === "type") {
        return { title: `${title} (${detail})`, text: formatSessionDate(value) };
    }
    const about =
        type === "score" || type === "badScore"
            ? `${title}, ${taskName}`
            : type === "mark"
              ? `${title}, ${formatSessionDate(heldOn)}`
              : title;
    const where = ["student", "place", "group", "date"].includes(type) ? ` (${detail})` : "";
    const texts = {
        keep: `Keep ${saved}, not ${given}`,
        use: `Use ${given}, not ${saved}`,
        new: "Add it as a new task",
        type: type === "noItems" ? `${value} items` : `Use ${value}, not ${given}`,
        leave: type === "badScore" ? `Leave out ${given}` : "Leave it out",
        pick: action === "pick" ? nameOf(conflict, value) : "",
    };
    return { title: `${about}${where}`, text: texts[action] };
}

// ---------------------------------------------------------------------------
// What was chosen
// ---------------------------------------------------------------------------

// "All 10 resolved. Kept 4 saved scores, used 2 scores from your file, corrected
// 2 scores and matched 2 students." conflicts: with none waiting.
export function describeChoices(conflicts) {
    const count = (test) => conflicts.filter(test).length;
    const answered = (type, action) =>
        count((conflict) => conflict.type === type && conflict.answer.action === action);
    const kept = answered("score", "keep");
    const used = answered("score", "use");
    const corrected = answered("badScore", "type");
    const leftScores = answered("badScore", "leave");
    const students = answered("student", "pick");
    const leftStudents = answered("student", "leave");
    const keptMarks = answered("mark", "keep");
    const usedMarks = answered("mark", "use");
    const dates = answered("date", "type");
    const leftDates = answered("date", "leave");
    const values = count(({ type }) => type === "value");
    const ofTasks = conflicts.filter(({ kind }) => kind === "tasks");
    const leftTasks = ofTasks
        .filter(({ answer }) => answer.action === "leave")
        .reduce((total, { tasks }) => total + (tasks?.length ?? 1), 0);
    const settled = count(({ kind, answer }) => kind === "tasks" && answer.action !== "leave");
    const parts = [
        kept && `kept ${plural(kept, "saved score")}`,
        used && `used ${plural(used, "score")} from your file`,
        corrected && `corrected ${plural(corrected, "score")}`,
        leftScores && `left out ${plural(leftScores, "score")}`,
        students && `matched ${plural(students, "student")}`,
        leftStudents && `left out ${plural(leftStudents, "row")}`,
        settled && `settled ${plural(settled, "question")} about tasks`,
        leftTasks && `left out ${plural(leftTasks, "task")}`,
        keptMarks && `kept ${plural(keptMarks, "saved mark")}`,
        usedMarks && `used ${plural(usedMarks, "mark")} from your file`,
        dates && `chose ${plural(dates, "date")}`,
        leftDates && `left out ${plural(leftDates, "date")}`,
        values && `settled ${plural(values, "question")} about marks`,
    ].filter(Boolean);
    if (!parts.length) return "";
    const text = formatList(parts);
    const all = conflicts.length === 1 ? "1 conflict" : `All ${conflicts.length}`;
    return `${all} resolved. ${text[0].toUpperCase()}${text.slice(1)}.`;
}
