// Which of the rule's criteria each group of tasks in a class record file goes
// to (spec/roles/professor.md §12): by the headings above the tasks and the
// letters their names start with. Pure functions.
import { criterionNameKey, getNameWords } from "@/lib/criterionNames";

// A heading such as "Teaching-Learning Activities: recitation, seatwork, …"
// starts with the criterion's name.
const MIN_START = 8;

const initialsOf = (words) =>
    words.length > 1 ? words.map((word) => (/^\d+$/.test(word) ? word : word[0])).join("") : "";

// How well a heading fits a criterion's name: 3 the same, 2 its initials (TLA),
// 1 one inside the other ("Midterm Exam" and "Exam"), 0 not at all.
function compareNames(heading, name) {
    const [a, b] = [criterionNameKey(heading), criterionNameKey(name)];
    if (!a || !b) return 0;
    if (a === b) return 3;
    const [wordsA, wordsB] = [getNameWords(heading), getNameWords(name)];
    if (initialsOf(wordsA) === b || initialsOf(wordsB) === a) return 2;
    const [short, long] = a.length < b.length ? [a, b] : [b, a];
    if (short.length >= MIN_START && long.startsWith(short)) return 1;
    const isInside = (inner, outer) =>
        inner.some((word) => /\p{L}/u.test(word)) && inner.every((word) => outer.includes(word));
    return isInside(wordsA, wordsB) || isInside(wordsB, wordsA) ? 1 : 0;
}

// How well a group fits a criterion: { isWhole, isSure, strength }, or null.
// isWhole: every name on the criterion's path is among the headings, or its own
// name is and each heading is a name on that path: a file seldom has the rule's
// top names, such as Course outcomes over CO 1. isSure: by the names themselves
// or their initials.
function compare({ path, letters }, leaf) {
    const words = [...path, letters].filter(Boolean);
    const best = leaf.path.map((name) => Math.max(0, ...words.map((w) => compareNames(w, name))));
    const own = best.at(-1);
    if (!own) return null;
    return {
        isWhole:
            best.every(Boolean) ||
            path.every((heading) => leaf.path.some((name) => compareNames(heading, name) > 0)),
        isSure: best.every((level) => level !== 1),
        // A longer path that fits says more: CO 1, TLA over TLA.
        strength: best.reduce((total, level) => total + level, 0),
    };
}

// groups: [{ key, path: [headings], letters }]. leaves: getRuleLeaves'. inUse:
// the ids of the criteria the file's tasks already have by name. Returns, for
// each group's key:
//   { leaf }              the criterion it goes to
//   { leaf: null, near }  not clear: the criteria that may be it, best first
//   { leaf: null, near: null }  the rule has no place for it
export function matchGroups(groups, leaves, inUse = []) {
    const used = new Set(inUse);
    const fits = new Map(
        groups.map((group) => [
            group.key,
            leaves
                .map((leaf) => ({ leaf, ...compare(group, leaf) }))
                .filter(({ strength }) => strength)
                .sort((a, b) => b.isWhole - a.isWhole || b.strength - a.strength),
        ]),
    );
    const found = new Map();
    for (const { key } of groups) {
        const [first, second] = fits.get(key);
        if (!first?.isWhole) continue;
        const isTie = second?.isWhole && second.strength === first.strength;
        if (isTie) continue;
        found.set(key, first);
        used.add(first.leaf.id);
    }
    // "Long Quiz" beside "Quiz" may not be the same criterion.
    const strongest = new Map();
    for (const { leaf, strength } of found.values()) {
        strongest.set(leaf.id, Math.max(strongest.get(leaf.id) ?? 0, strength));
    }
    const isMatch = ({ leaf, isSure, strength }) => isSure || strength === strongest.get(leaf.id);

    const free = leaves.filter((leaf) => !used.has(leaf.id));
    return new Map(
        groups.map(({ key }) => {
            const match = found.get(key);
            if (match && isMatch(match)) return [key, { leaf: match.leaf }];
            const near = fits
                .get(key)
                .filter(({ leaf, isWhole }) => isWhole || !used.has(leaf.id))
                .map(({ leaf }) => leaf);
            if (!near.length && !free.length) return [key, { leaf: null, near: null }];
            return [key, { leaf: null, near }];
        }),
    );
}
