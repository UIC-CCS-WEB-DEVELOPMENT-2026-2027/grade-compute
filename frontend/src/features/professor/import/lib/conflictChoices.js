// The choices of one conflict, in words (spec/roles/professor.md §12,
// "Conflicts"). None is chosen in advance and none looks recommended. Pure.
import { plural } from "@/features/professor/lib/record";
import { MARK_LABELS, NO_DATE } from "@/features/professor/lib/recordAttendance";
import { isDay } from "./matchAttendance";
import { toItems } from "./matchTasks";

// The two that need more than a press: typing a number, and picking from a list.
export const TYPED = "typed";
export const OTHER = "other";

const option = (action, title, lines = [], value) => ({
    key: value === undefined ? action : `${action}:${value}`,
    answer: value === undefined ? { action } : { action, value },
    title,
    lines: lines.filter(Boolean),
});
const toPicks = (conflict, line) =>
    conflict.suggested.map(({ value, name, detail }) =>
        option("pick", name, [detail, line], value),
    );
const typed = (title, hint, input = "number") => ({
    key: TYPED,
    title,
    lines: [hint].filter(Boolean),
    input,
});
const other = (title, list) => (list.length ? [{ key: OTHER, title, lines: [], list }] : []);

// facts: getScoreFacts', for a score that differs from the saved one. Returns
// [{ key, title, lines, answer }]. The one to type in has the key TYPED, no answer
// yet, and input: "number" or "date"; the one with a list (of { value, name }) has the key OTHER.
export function getChoices(conflict, facts = null) {
    const { saved, given } = conflict;
    switch (conflict.type) {
        case "score":
            return [
                option("keep", `Keep ${saved}`, facts?.keep),
                option("use", `Use ${given}`, facts?.use),
            ];
        case "badScore":
            return [
                typed("Type the right score", `A whole number from 0 to ${conflict.maxScore}`),
                option("leave", "Leave it out", [
                    saved === null
                        ? "The student gets no score for this task."
                        : `The saved score, ${saved}, stays.`,
                ]),
            ];
        case "items": {
            const { savedScores, savedAbove } = conflict;
            return [
                option("keep", `Keep ${saved}`, ["The number of items in CompUGrade"]),
                option("use", `Use ${given}`, [
                    "The number of items in your file",
                    savedScores &&
                        `The percentage of ${plural(savedScores, "saved score")} changes.`,
                    savedAbove &&
                        `${plural(savedAbove, "saved score")} ${savedAbove === 1 ? "is" : "are"} above ${given}, so you will have to correct ${savedAbove === 1 ? "it" : "them"}.`,
                ]),
            ];
        }
        case "noItems":
            return [
                typed(
                    "Type the number of items",
                    conflict.highest
                        ? `The highest score in your file is ${conflict.highest}.`
                        : "",
                ),
                option("leave", "Leave it out", ["This task and its scores aren't imported."]),
            ];
        case "group":
            return [
                ...toPicks(conflict),
                ...other(
                    conflict.suggested.length ? "Another criterion" : "Choose the criterion",
                    conflict.others,
                ),
                option("leave", "Leave them out", ["These tasks aren't imported."]),
            ];
        case "place":
            return [
                ...toPicks(conflict, "The task at this place in your class"),
                option("new", "Add it as a new task"),
                ...other("Another task of your class", conflict.others),
                option("leave", "Leave it out", ["This task and its scores aren't imported."]),
            ];
        case "date":
            return [
                typed("Choose the date", "", "date"),
                option("leave", "Leave it out", ["This column isn't imported."]),
            ];
        case "value":
            return [
                ...Object.entries(MARK_LABELS).map(([status, label]) =>
                    option("pick", label, [], status),
                ),
                option("leave", "Leave these cells out", ["They aren't imported."]),
            ];
        case "mark":
            return [
                option("keep", `Keep ${MARK_LABELS[saved]}`, ["The mark in CompUGrade"]),
                option("use", `Use ${MARK_LABELS[given]}`, [
                    conflict.isEmpty
                        ? "The cell in your file is empty, which counts as Present."
                        : "The mark in your file",
                ]),
            ];
        default:
            return [
                ...toPicks(conflict),
                ...other(
                    conflict.suggested.length ? "Another student" : "Choose the student",
                    conflict.others,
                ),
                option("leave", "Leave this row out", ["Its scores aren't imported."]),
            ];
    }
}

// What is chosen on the screen: { key, text (typed), other (picked from the
// list) }. Nothing at first, or an earlier answer.
export function toDraft(conflict, answer) {
    const draft = { key: null, text: "", other: "" };
    if (!answer) return draft;
    const { action, value } = answer;
    if (action === "type") return { ...draft, key: TYPED, text: value };
    const isListed = action === "pick" && conflict.others?.some((each) => each.value === value);
    if (isListed) return { ...draft, key: OTHER, other: String(value) };
    return { ...draft, key: action === "pick" ? `pick:${value}` : action };
}

// The answer a draft gives: { answer } or { error }, both null with nothing
// chosen.
export function readDraft(conflict, choices, { key, text, other: picked }) {
    const choice = choices.find((each) => each.key === key);
    if (!choice) return { answer: null, error: null };
    if (key === TYPED && conflict.type === "date") {
        const error = isDay(text) ? (conflict.taken[text] ?? null) : NO_DATE;
        return error ? { answer: null, error } : { answer: { action: "type", value: text }, error };
    }
    if (key === TYPED) {
        const value = text.trim();
        const isRight =
            conflict.type === "noItems"
                ? toItems(value) !== null
                : /^\d+$/.test(value) && Number(value) <= conflict.maxScore;
        const limits =
            conflict.type === "noItems"
                ? "Type a whole number from 1 to 100000."
                : `Type a whole number from 0 to ${conflict.maxScore}.`;
        return isRight
            ? { answer: { action: "type", value }, error: null }
            : { answer: null, error: limits };
    }
    if (key === OTHER) {
        const found = choice.list.find(({ value }) => String(value) === picked);
        return found
            ? { answer: { action: "pick", value: found.value }, error: null }
            : { answer: null, error: "Choose one from the list." };
    }
    return { answer: choice.answer, error: null };
}
