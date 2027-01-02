// Which task of the class each column of a class record file is, and what the
// new ones are called (spec/roles/professor.md §12, "How things are matched").
// Pure functions.
import { nextTaskTitle, titleKey } from "@/features/professor/lib/taskNames";
import { matchGroups } from "./matchGroups";

const MAX_TITLE = 100;
const MAX_ITEMS = 100000;

const isItems = (number) => Number.isInteger(number) && number >= 1 && number <= MAX_ITEMS;

// The number of items someone typed, or null when a task can't have it.
export function toItems(text) {
    const clean = String(text ?? "").trim();
    return /^\d+$/.test(clean) && isItems(Number(clean)) ? Number(clean) : null;
}

// "AT" of "AT 2", as names are compared: what numbered names have in common.
const withoutNumber = (title) => title.trim().replace(/[0-9]+$/, "");
const familyKey = (title) => titleKey(withoutNumber(title));

export const describePath = (path) => path.join(" › ");

function countEach(keys) {
    const counts = new Map();
    for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
    return counts;
}

// The file's tasks as they are matched. A name the sheet has twice makes every
// task with those words a repeated one: AT1 and AT2 under each CO. So does a name
// in hidden, the keys of the class's tasks that the record doesn't show.
function listTasks({ id, part }, readColumn, hidden) {
    const listed = part.tasks.map((task) => {
        const title = task.title.slice(0, MAX_TITLE).trim();
        const scores = readColumn(task.column);
        return {
            id: `${id}:${task.column}`,
            column: task.column,
            title,
            path: task.groups.map((group) => group.name),
            letters: task.letters,
            items: isItems(task.items) ? task.items : null,
            fileItems: task.items,
            hasScores: scores.length > 0,
            highest: Math.max(0, ...scores.map(({ score }) => score ?? 0)),
            key: titleKey(title),
            family: familyKey(title),
        };
    });
    const counts = countEach(listed.map(({ key }) => key));
    const familiesOf = (isOne) => new Set(listed.filter(isOne).map(({ family }) => family));
    const repeated = familiesOf(({ key }) => counts.get(key) > 1);
    const taken = familiesOf(({ key }) => hidden.has(key));
    // Under CO 1, the TLAs and the ATs are two questions when it isn't clear where
    // they go. Essay and Journal under Written Works are one.
    const isApart = ({ path, letters }) => {
        const inGroup = listed.filter((task) => describePath(task.path) === describePath(path));
        const many = countEach(inGroup.map((task) => task.letters.toLowerCase()));
        return (
            many.get(letters.toLowerCase()) > 1 &&
            [...many.values()].filter((n) => n > 1).length > 1
        );
    };
    return listed.map((task) => ({
        ...task,
        group: JSON.stringify([task.path, task.letters.toLowerCase()]),
        question:
            describePath(isApart(task) ? [...task.path, task.letters] : task.path) ||
            task.letters ||
            task.title,
        isRepeated: repeated.has(task.family) || taken.has(task.family),
        isTaken: taken.has(task.family) && !repeated.has(task.family),
    }));
}

// Why a repeated name's place may be wrong, or "". rows: the students both have.
function findDoubt(task, other, { rows, readCell, getSaved }) {
    if (task.items !== null && task.items !== other.maxScore) {
        return `It has ${task.items} items in your file and ${other.maxScore} in your class.`;
    }
    let both = 0;
    let different = 0;
    for (const { entryId, row } of rows) {
        const given = readCell(row, task.column);
        const saved = getSaved(entryId, other.ref);
        if (!given || saved === null) continue;
        both += 1;
        if (given.score !== saved) different += 1;
    }
    return different > both / 2 ? "Most of its scores are different from the ones saved." : "";
}

// item: a part that is imported (matchTerms). It gives:
//   tasks      [{ id, column, title, path, leaf, state, ref, name, maxScore,
//              items, hasScores, isRenamed, isTaken }]. isTaken: renamed
//              because of a hidden task. state is
//                "existing"  ref is the class's task
//                "new"       name, leaf and maxScore are what it will have
//                "empty"     a number of items but no scores: added when ticked
//                "unclear"   see conflicts
//                "noPlace"   the rule has no criterion for it
//                "left"      the professor left it out
//                "blank"     nothing to import
//              maxScore is null while it isn't known
//   hidden     the names of the class's tasks in this term under a criterion its
//              rule no longer has. They are never the file's: the record doesn't
//              show or count them, and only their names are still taken
//   conflicts  for getConflicts (matchFile.js)
// leaves: getRuleLeaves'. recordTasks: the class's (getRecordTasks). rows: [{
// entryId, row }], the students matched by name. getSaved(entryId, ref) and
// hasSaved(ref): the class's scores. answers: the resolved conflicts. added: the
// ids of the empty tasks the professor ticked.
export function matchTasks(item, classData, { answers = {}, added = [] } = {}) {
    const { leaves, readCell, readColumn, getSaved, countSaved } = classData;
    const leafOf = new Map(leaves.map((leaf) => [leaf.id, leaf]));
    const allInTerm = classData.recordTasks.filter((task) => task.term === item.term);
    const inTerm = allInTerm.filter((task) => leafOf.has(task.criterionKey));
    const hidden = allInTerm.filter((task) => !leafOf.has(task.criterionKey));
    const tasks = listTasks(item, readColumn, new Set(hidden.map(({ title }) => titleKey(title))));
    const conflicts = [];
    const taken = new Set();

    const isWanted = (task) => task.hasScores || added.includes(task.id);
    const attach = (task, other) => {
        taken.add(other.ref);
        Object.assign(task, { state: "existing", other, leaf: leafOf.get(other.criterionKey) });
    };
    const askPlace = (task, other, text) => {
        task.state = "unclear";
        const free = inTerm.filter((each) => !taken.has(each.ref) && each !== other);
        conflicts.push({
            id: `place:${task.id}`,
            kind: "tasks",
            type: "place",
            title: task.title,
            detail: [describePath(task.path), item.name].filter(Boolean).join(", "),
            text: `${
                task.isTaken
                    ? "Your class has this name under a criterion its rule no longer has"
                    : "Your file uses this name more than once"
            }, so it was matched by its place. ${text}`,
            suggested: other ? [toOption(other)] : [],
            others: free.map(toOption),
            answer: null,
        });
    };
    const toOption = (each) => ({
        value: each.ref,
        name: each.title,
        detail: describePath(leafOf.get(each.criterionKey).path),
    });

    // A name that doesn't repeat finds one task, in whatever criterion it is.
    for (const task of tasks) {
        if (task.isRepeated) continue;
        const same = inTerm.find(
            (each) => !taken.has(each.ref) && titleKey(each.title) === task.key,
        );
        if (same) attach(task, same);
    }

    // Where the other tasks go: with the tasks of their group that the class
    // already has, or else by the group's headings.
    const homes = new Map();
    for (const { group, state, leaf } of tasks) {
        if (state !== "existing") continue;
        homes.set(group, homes.has(group) && homes.get(group) !== leaf ? null : leaf);
    }
    const open = tasks.filter((task) => !task.state);
    const groups = new Map();
    for (const { group, path, letters } of open) {
        if (!homes.get(group)) groups.set(group, { key: group, path, letters });
    }
    const placed = matchGroups(
        [...groups.values()],
        leaves,
        tasks.flatMap(({ leaf }) => (leaf ? [leaf.id] : [])),
    );
    const asked = new Map();
    for (const task of open) {
        const home = homes.get(task.group);
        const found = home ? { leaf: home } : placed.get(task.group);
        task.leaf = found.leaf;
        if (found.leaf) continue;
        if (!found.near) {
            task.state = task.hasScores ? "noPlace" : "blank";
            continue;
        }
        const question = asked.get(task.question) ?? { near: found.near, tasks: [] };
        question.tasks.push(task);
        asked.set(task.question, question);
    }
    for (const [name, { near, tasks: about }] of asked) {
        const id = `group:${item.id}:${name}`;
        const given = answers[id];
        const leaf = given?.action === "pick" ? leafOf.get(given.value) : null;
        const isLeft = given?.action === "leave";
        for (const task of about) {
            if (leaf) task.leaf = leaf;
            else task.state = isLeft ? "left" : "unclear";
        }
        if (!about.some(isWanted)) {
            if (!leaf) for (const task of about) task.state = task.items ? "empty" : "blank";
            continue;
        }
        const toLeafOption = (each) => ({ value: each.id, name: describePath(each.path) });
        conflicts.push({
            id,
            kind: "tasks",
            type: "group",
            title: name,
            detail: item.name,
            tasks: about.map(({ title }) => title),
            text: "It isn't clear which criterion of your rule these tasks belong to.",
            suggested: near.map(toLeafOption),
            others: leaves.filter((each) => !near.includes(each)).map(toLeafOption),
            answer: leaf || isLeft ? given : null,
        });
    }

    // Repeated names: the second AT under CO 2 is the class's second AT there.
    const families = new Map();
    for (const task of tasks) {
        if (!task.isRepeated || task.state || !task.leaf) continue;
        const key = JSON.stringify([task.leaf.id, task.family]);
        families.set(key, [...(families.get(key) ?? []), task]);
    }
    for (const family of families.values()) {
        const [{ leaf, family: words }] = family;
        for (const task of family) {
            const given = answers[`place:${task.id}`];
            const picked =
                given?.action === "pick" &&
                inTerm.find((each) => each.ref === given.value && !taken.has(each.ref));
            if (!picked && !["new", "leave"].includes(given?.action)) continue;
            askPlace(task, picked || null, "");
            Object.assign(conflicts.at(-1), { answer: given });
            task.isDecided = true;
            task.state = given.action === "leave" ? "left" : null;
            if (picked) attach(task, picked);
        }
        const rest = family.filter((task) => !task.isDecided);
        const own = inTerm.filter(
            (each) =>
                each.criterionKey === leaf.id &&
                familyKey(each.title) === words &&
                !taken.has(each.ref),
        );
        let place = 0;
        for (const task of rest) {
            const other = own[place];
            if (!other) break;
            // One with no scores yet isn't the class's task that has some.
            const isSkipped =
                rest.length !== own.length && !task.hasScores && countSaved(other.ref) > 0;
            if (isSkipped) continue;
            place += 1;
            const doubt = findDoubt(task, other, { rows: classData.rows, readCell, getSaved });
            if (doubt) askPlace(task, other, doubt);
            else attach(task, other);
        }
    }

    // What is left is new.
    const titles = allInTerm.map((each) => each.title);
    for (const task of tasks) {
        if (task.state) continue;
        if (!isWanted(task)) {
            task.state = task.items ? "empty" : "blank";
            continue;
        }
        task.state = "new";
        task.name = task.title;
        if (task.isRepeated) {
            const last = titles.findLast((title) => familyKey(title) === task.family);
            const isNumbered = /[0-9]$/.test(task.title);
            const words = withoutNumber(task.title);
            task.name = last
                ? nextTaskTitle([last], "", { taken: titles })
                : `${words}${isNumbered ? "" : " "}1`;
        }
        titles.push(task.name);
    }

    // The number of items.
    for (const task of tasks) {
        if (task.state === "existing") {
            const { other, items } = task;
            task.maxScore = other.maxScore;
            if (items === null || items === other.maxScore) continue;
            const id = `items:${task.id}`;
            const given = answers[id];
            const isAnswered = ["keep", "use"].includes(given?.action);
            if (given?.action !== "keep") task.maxScore = items;
            conflicts.push({
                id,
                kind: "tasks",
                type: "items",
                title: other.title,
                detail: item.name,
                text: "Your file has a different number of items from your class.",
                saved: other.maxScore,
                given: items,
                savedScores: countSaved(other.ref),
                savedAbove: countSaved(other.ref, items),
                answer: isAnswered ? given : null,
            });
        } else if (task.state === "new") {
            task.maxScore = task.items;
            if (task.items !== null) continue;
            const id = `noItems:${task.id}`;
            const given = answers[id];
            const typed = given?.action === "type" ? toItems(given.value) : null;
            const isLeft = given?.action === "leave";
            task.maxScore = typed;
            if (isLeft) task.state = "left";
            conflicts.push({
                id,
                kind: "tasks",
                type: "noItems",
                title: task.name,
                detail: [describePath(task.leaf.path), item.name].join(", "),
                text:
                    task.fileItems === null
                        ? "Your file has scores for this task but not its number of items."
                        : `Its number of items is ${task.fileItems} in your file, and CompUGrade takes whole numbers only.`,
                highest: task.highest,
                answer: typed || isLeft ? given : null,
            });
        }
    }

    return {
        tasks: tasks.map((task) => ({
            id: task.id,
            column: task.column,
            title: task.title,
            path: task.path,
            leaf: task.leaf ?? null,
            state: task.state,
            ref: task.other?.ref ?? null,
            name: task.other?.title ?? task.name ?? task.title,
            isRenamed:
                task.isRepeated &&
                ["existing", "new"].includes(task.state) &&
                (task.other?.title ?? task.name) !== task.title,
            isTaken: task.isTaken,
            savedMaxScore: task.other?.maxScore ?? null,
            maxScore: task.maxScore ?? null,
            items: task.items,
            hasScores: task.hasScores,
        })),
        hidden: hidden.map(({ title }) => title),
        conflicts,
    };
}
