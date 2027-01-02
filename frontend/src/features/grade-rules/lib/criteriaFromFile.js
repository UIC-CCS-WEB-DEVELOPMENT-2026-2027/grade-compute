// The criteria of a class record file and what each is worth
// (spec/roles/professor.md §12). Every task's worth comes from putting made-up
// scores through the file's formulas; the headings give the criteria's names.
import { MAX_CRITERIA_PER_LEVEL, MAX_DEPTH, MAX_NAME_LENGTH } from "@/lib/rules";

// Highest scores to try, all different, so a mean of percentages and a total
// over a total come out differently.
const OTHER_ITEMS = [10, 30, 20, 50, 25, 40, 15, 60, 35, 45];
const SAME = 1e-4;

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

// What each task is worth, from the file's formulas:
//   { base, top, shares, items, isLowestDropped }
// shares add up to 1. items are the highest scores they were measured with.
// Null when the formulas don't give numbers.
function measure(readRaw, items) {
    const zeros = items.map(() => 0);
    const top = readRaw(items, items);
    const base = readRaw(zeros, items);
    if (!isNumber(top) || !isNumber(base) || top - base < 1) return null;
    const swap = (scores, index, score) =>
        scores.map((given, at) => (at === index ? score : given));
    const without = items.map((_, index) => readRaw(swap(items, index, 0), items));
    const alone = items.map((item, index) => readRaw(swap(zeros, index, item), items));
    if (![...without, ...alone].every(isNumber)) return null;
    const lost = without.map((value) => (top - value) / (top - base));
    const gained = alone.map((value) => (value - base) / (top - base));
    // Leaving out the lowest: one bad score costs nothing, one good score counts.
    const isLowestDropped = lost.some((share, index) => share < SAME && gained[index] > SAME);
    return {
        base,
        top,
        items,
        shares: isLowestDropped ? gained.map((share) => share / sum(gained)) : lost,
        isLowestDropped,
    };
}

// The same for a part's tasks. full: their highest scores. canSetItems: which
// of those the formulas follow. isBlank: the columns with no scores at all. The
// grade may hold without them, as it does for a criterion with no tasks yet,
// and each is then weighed against the rest.
export function measureTasks(readRaw, { full, canSetItems, isBlank }) {
    const real = full.map((_, index) => index).filter((index) => !isBlank[index]);
    const spread = (values, blanks) => {
        const all = [...blanks];
        real.forEach((index, at) => (all[index] = values[at]));
        return all;
    };
    const readReal = (blanks) => (scores, items) =>
        readRaw(spread(scores, blanks), spread(items, full));
    const measureBest = (read, indexes) => {
        const own = measure(
            read,
            indexes.map((index) => full[index]),
        );
        if (!own || !indexes.some((index) => canSetItems[index])) return own;
        const others = indexes.map((index, at) =>
            canSetItems[index] ? OTHER_ITEMS[at % OTHER_ITEMS.length] : full[index],
        );
        const tried = measure(read, others);
        // A highest total typed by hand doesn't follow the items we try.
        return tried && Math.abs(tried.top - own.top) < 0.01 ? tried : own;
    };

    const empty = full.map(() => null);
    const found =
        real.length && real.length < full.length ? measureBest(readReal(empty), real) : null;
    if (!found || Math.abs(found.top - 100) > 0.5) {
        return measureBest(
            readRaw,
            full.map((_, index) => index),
        );
    }
    const zeros = real.map(() => 0);
    const weights = full.map((item, index) => {
        if (!isBlank[index]) return found.shares[real.indexOf(index)];
        const blanks = empty.map((none, at) => (at === index ? item : none));
        const lifted = readReal(blanks)(zeros, found.items);
        // The grade is then a mean of the base, for the rest, and 100.
        return isNumber(lifted) && lifted < 100 ? (lifted - found.base) / (100 - lifted) : 0;
    });
    return {
        ...found,
        items: spread(found.items, full),
        shares: weights.map((weight) => weight / sum(weights)),
    };
}

// Nearly the same, as the file's own rounding can leave a little between them.
const isLevel = (values) => {
    const highest = Math.max(...values);
    return highest - Math.min(...values) <= highest * 0.01 + 1e-9;
};

// Whether a criterion's tasks count as one: each the same (a mean), or each by
// its items (a total over a total).
function countsAsOne(indexes, { shares, items }, useTotals) {
    return isLevel(indexes.map((at) => (useTotals ? shares[at] / items[at] : shares[at])));
}

function groupBy(list, getKey) {
    const groups = new Map();
    for (const item of list) {
        const key = getKey(item);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
    }
    return [...groups.values()];
}

// The smallest set of tasks the formulas take together that has this one.
function findOwnSet(column, sets, count) {
    const own = sets.filter((set) => set.has(column) && set.size < count);
    if (!own.length) return "";
    const smallest = own.reduce((best, set) => (set.size < best.size ? set : best));
    return [...smallest].sort((a, b) => a - b).join(",");
}

// The leaf criteria: [{ path: [names], tasks: [indexes] }].
function findLeaves(tasks, sets, measured, useTotals) {
    const indexes = tasks
        .map((_, index) => index)
        .filter((index) => measured.shares[index] > SAME / 10);
    const pathOf = (index) => tasks[index].groups.map((group) => group.name);
    const isOne = (list) => countsAsOne(list, measured, useTotals);

    return groupBy(indexes, (index) => JSON.stringify(pathOf(index))).flatMap((inGroup) => {
        const path = pathOf(inGroup[0]);
        const isExams = path.length > 0 && /exam/i.test(path.at(-1));
        const bySet = groupBy(inGroup, (index) =>
            findOwnSet(tasks[index].column, sets, indexes.length),
        );
        const parts = bySet.flatMap((list) => {
            const byLetters = groupBy(list, (index) => tasks[index].letters.toLowerCase());
            // Midterm Exam and Finals Exam are two criteria; Essay and Journal
            // under Written Works are one.
            const areAllDifferent = byLetters.length === list.length && list.length > 1;
            const hasName = path.length > 0 && !isExams;
            if (isOne(list) && !(areAllDifferent && !hasName)) return [list];
            if (byLetters.length > 1 && byLetters.every(isOne)) return byLetters;
            return groupBy(list, (index) => {
                const worth = useTotals
                    ? measured.shares[index] / measured.items[index]
                    : measured.shares[index];
                return `${tasks[index].letters.toLowerCase()}|${worth.toPrecision(3)}`;
            });
        });
        if (parts.length === 1 && path.length) return [{ path, tasks: parts[0] }];
        return parts.map((list) => {
            const letters = [...new Set(list.map((index) => tasks[index].letters).filter(Boolean))];
            const name = letters.join(", ") || (list.length > 1 ? "Scores" : tasks[list[0]].title);
            const isSameAsGroup = name.toLowerCase() === path.at(-1)?.toLowerCase();
            return { path: isSameAsGroup ? path : [...path, name], tasks: list };
        });
    });
}

// A name the rule can hold (spec §12, "Names"): the part before its first
// colon, bracket or dash, or its first 30 characters.
function shorten(name) {
    if (name.length <= MAX_NAME_LENGTH) return { name, isShortened: false };
    const start = name.split(/\s*(?:[:([{]|\s[-–—]\s|[–—])/)[0].trim();
    const short =
        start && start.length <= MAX_NAME_LENGTH ? start : name.slice(0, MAX_NAME_LENGTH).trim();
    return { name: short, isShortened: true };
}

// Weights within a hair of whole percentages are those: the file's own rounding
// makes 50% come out as 49.99%.
function tidyWeights(node) {
    const percents = node.children.map((child) => (child.weight / node.weight) * 100);
    const whole = percents.map(Math.round);
    const isClose = percents.every((percent, index) => Math.abs(percent - whole[index]) < 0.05);
    if (!isClose || sum(whole) !== 100) return;
    node.children.forEach((child, index) => (child.weight = (whole[index] / 100) * node.weight));
}

// Nested criteria from the leaves: [{ name, weight, isShortened, children,
// tasks }], or null when the rule can't hold them (more than 8 in a level).
function nest(leaves, shares) {
    const root = { children: [] };
    for (const leaf of leaves) {
        // At most 3 levels: the innermost names are joined.
        const path =
            leaf.path.length > MAX_DEPTH
                ? [...leaf.path.slice(0, MAX_DEPTH - 1), leaf.path.slice(MAX_DEPTH - 1).join(" ")]
                : leaf.path;
        let level = root;
        path.forEach((fullName, depth) => {
            const isLeaf = depth === path.length - 1;
            const existing = level.children.find(
                (node) => node.fullName === fullName && node.children.length,
            );
            if (existing && !isLeaf) {
                level = existing;
                return;
            }
            const node = {
                fullName,
                ...shorten(fullName),
                children: [],
                tasks: isLeaf ? leaf.tasks : [],
            };
            level.children.push(node);
            level = node;
        });
    }

    const finish = (node) => {
        // A group with one criterion is that criterion.
        while (node.children.length === 1 && node !== root) {
            const [only] = node.children;
            node.tasks = only.tasks;
            node.children = only.children;
        }
        const used = new Map();
        for (const child of node.children) {
            finish(child);
            const key = child.name.toLowerCase();
            const count = (used.get(key) ?? 0) + 1;
            used.set(key, count);
            if (count > 1) {
                const end = ` ${count}`;
                child.name = `${child.name.slice(0, MAX_NAME_LENGTH - end.length)}${end}`;
            }
        }
        node.weight = node.children.length
            ? sum(node.children.map((child) => child.weight))
            : sum(node.tasks.map((index) => shares[index]));
        tidyWeights(node);
    };
    finish(root);
    const isTooWide = (node) =>
        node.children.length > MAX_CRITERIA_PER_LEVEL || node.children.some(isTooWide);
    const isTooSmall = (node) =>
        node.children.some((child) => child.weight < node.weight * 0.00995 || isTooSmall(child));
    return isTooWide(root) || isTooSmall(root) ? null : root.children;
}

// The criteria of a part, as createTree takes them, or null when a rule can't
// hold them: { criteria, useTotals }. together: what the formulas add up
// (readRowFormulas), for the grade's own formulas. hasTotals: whether they
// divide several scores by one number.
export function readCriteria(tasks, together, measured, hasTotals) {
    const sets = together.map(({ tasks: columns }) => columns);
    const groups = groupBy(
        tasks.map((_, index) => index),
        (index) =>
            `${tasks[index].groups.map(({ name }) => name)}|${findOwnSet(tasks[index].column, sets, tasks.length)}|${tasks[index].letters}`,
    ).filter((list) => new Set(list.map((index) => measured.items[index])).size > 1);
    const means = groups.filter((list) => countsAsOne(list, measured, false)).length;
    const totals = groups.filter((list) => countsAsOne(list, measured, true)).length;
    // With the same highest score in every task, both give the same.
    const useTotals = totals > means || (totals === means && hasTotals);
    const leaves = findLeaves(tasks, sets, measured, useTotals).sort(
        (a, b) => a.tasks[0] - b.tasks[0],
    );
    return { criteria: leaves.length ? nest(leaves, measured.shares) : null, useTotals };
}

// The criteria from the headings only, for a file whose grades are typed.
// weights: { [index]: what each task is worth }, or null to share it equally.
export function readCriteriaFromHeadings(tasks, percents) {
    const leaves = groupBy(
        tasks.map((_, index) => index),
        (index) => {
            const path = tasks[index].groups.map(({ name }) => name);
            return JSON.stringify(
                path.length ? path : [tasks[index].letters || tasks[index].title],
            );
        },
    ).map((list) => ({
        path: tasks[list[0]].groups.length
            ? tasks[list[0]].groups.map(({ name }) => name)
            : [tasks[list[0]].letters || tasks[list[0]].title],
        tasks: list,
    }));

    // A heading's own percentage, or one in another heading about it, such as
    // "Quiz Average (30%)".
    const percentOf = (leaf) => {
        const [first] = leaf.tasks;
        const { groups, percent } = tasks[first];
        const given = groups.at(-1)?.percent ?? (groups.length ? null : percent);
        if (given) return given;
        const name = leaf.path.at(-1).toLowerCase();
        return percents.find((item) => item.name.toLowerCase().startsWith(name))?.percent ?? null;
    };
    const given = leaves.map(percentOf);
    const missing = given.filter((percent) => !percent).length;
    const rest = 100 - sum(given.map((percent) => percent ?? 0));
    // One without a percentage, such as the exam, has what the others leave.
    if (missing === 1 && given.length > 1 && rest >= 1) given[given.indexOf(null)] = rest;
    const total = sum(given.map((percent) => percent ?? 0));
    const hasWeights = given.every(Boolean) && Math.abs(total - 100) < 0.5;
    const shares = tasks.map(() => 0);
    leaves.forEach((leaf, index) => {
        const weight = hasWeights ? given[index] : 100 / leaves.length;
        for (const task of leaf.tasks) shares[task] = weight / 100 / leaf.tasks.length;
    });
    return { criteria: leaves.length ? nest(leaves, shares) : null, hasWeights };
}
