// What moving a student's own subject to another rule does (F7, T-JM-191):
// which criteria have tasks, where those go, and the grades before and after.
// Pure functions. The API makes the change (backend/app/Support/RuleChange.php).
//
// moves = { [criterionKey]: the new rule's criterion id, or null (not counted) }
import { calculateUnofficialFinalGrade, calculateUnofficialGrade, toTaskList } from "@/lib/grades";
import { getRuleLeaves } from "@/lib/rules";
import { TERM_KEYS, getClassTerms } from "@/lib/terms";

const toName = (name) => String(name).trim().toLowerCase();

// The criteria that have tasks in any term: the rule's own, in its order, then
// the ones whose tasks don't count now. titles: their tasks. label: the
// criterion's name under its parents. Both names are null for one the rule
// doesn't have.
export function getTaskGroups(enrolment) {
    const titles = new Map();
    TERM_KEYS.forEach((term) => {
        Object.entries(enrolment.grades?.[term] ?? {}).forEach(([key, tasks]) => {
            const list = toTaskList(tasks).map((task) => task.title);
            if (list.length) titles.set(key, [...(titles.get(key) ?? []), ...list]);
        });
    });
    const leaves = getRuleLeaves(enrolment.rule);
    const counted = leaves
        .filter((leaf) => titles.has(leaf.id))
        .map((leaf) => ({
            key: leaf.id,
            name: leaf.name,
            label: leaf.path.join(" › "),
            counted: true,
        }));
    const known = new Set(leaves.map((leaf) => leaf.id));
    const others = [...titles.keys()]
        .filter((key) => !known.has(key))
        .map((key) => ({ key, name: null, label: null, counted: false }));
    return [...counted, ...others].map((group) => ({ ...group, titles: titles.get(group.key) }));
}

// Where each group starts: on the new rule's criterion with the same name.
// undefined when there is none, or more than one, so the student chooses.
// Tasks that don't count now stay that way.
export function getStartingMoves(groups, newRule) {
    const leaves = getRuleLeaves(newRule).map((leaf) => ({
        id: leaf.id,
        name: toName(leaf.name),
        label: toName(leaf.path.join(" › ")),
    }));
    const findOne = (matches) => (matches.length === 1 ? matches[0].id : undefined);
    const start = ({ name, label, counted }) =>
        counted
            ? (findOne(leaves.filter((leaf) => leaf.label === toName(label))) ??
              findOne(leaves.filter((leaf) => leaf.name === toName(name))))
            : null;
    return Object.fromEntries(groups.map((group) => [group.key, start(group)]));
}

// The record's grades under the new rule (a copy, for the preview). Tasks that
// won't count are left out.
function applyRuleChange(enrolment, newRule, moves) {
    const moveTerm = (criteria) => {
        const moved = {};
        Object.entries(criteria ?? {}).forEach(([key, tasks]) => {
            const target = moves[key];
            const list = toTaskList(tasks);
            if (target && list.length) moved[target] = [...(moved[target] ?? []), ...list];
        });
        return moved;
    };
    return {
        ...enrolment,
        rule: newRule,
        grades: Object.fromEntries(
            TERM_KEYS.map((term) => [term, moveTerm(enrolment.grades?.[term])]),
        ),
    };
}

// The expected grades now and with the new rule, and how many tasks that count
// now would stop counting.
export function getRuleChangePreview(enrolment, newRule, moves) {
    const after = applyRuleChange(enrolment, newRule, moves);
    return {
        terms: getClassTerms(enrolment.class?.gradingPeriods).map(({ key, label }) => ({
            key,
            label,
            now: calculateUnofficialGrade(enrolment, key, enrolment.rule),
            next: calculateUnofficialGrade(after, key, newRule),
        })),
        final: {
            now: calculateUnofficialFinalGrade(enrolment, enrolment.rule),
            next: calculateUnofficialFinalGrade(after, newRule),
        },
        lostTaskCount: getTaskGroups(enrolment)
            .filter((group) => group.counted && !moves[group.key])
            .reduce((total, group) => total + group.titles.length, 0),
    };
}
