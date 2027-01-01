// Task names in a term (spec/roles/professor.md §5, §11, T-JM-199). Pure
// functions: when two names are the same, the name the + column gives a task,
// and which new or renamed tasks have another task's name. The API compares
// names the same way (backend/app/Support/TaskNames.php).

// What two titles share when they're one name: capitals, spaces, dots and
// dashes don't count ("TLA 1", "TLA.1" and "tla1"), except between two digits
// ("Quiz 1.1" isn't "Quiz 11").
export function titleKey(title) {
    return String(title ?? "")
        .toLowerCase()
        .replace(/([0-9]?)[\s.\p{Pd}]+(?=([0-9]?))/gu, (_, before, after) =>
            before && after ? `${before} ` : before,
        );
}

// The number at the end of a title, and what comes before it.
function splitTitle(title) {
    const match = String(title ?? "")
        .trim()
        .match(/^(.*?)([0-9]+)$/);
    return match ? { words: match[1], number: Number(match[2]) } : null;
}

// The next task's title in a group (titles: its tasks', in order): the number
// at the end of the last one continued (TLA.3 → TLA.4), or " 2" after a title
// with no number. An empty group continues from alike, the titles in the groups
// whose criterion has its name, or else starts at "<criterion> 1". The number is
// one past the highest that taken, the term's titles, has after the same words.
export function nextTaskTitle(titles, criterionName, { alike = [], taken = [] } = {}) {
    const isTyped = (title) => Boolean(String(title ?? "").trim());
    const last = titles.findLast(isTyped) ?? alike.findLast(isTyped);
    const start = last
        ? (splitTitle(last) ?? { words: `${last.trim()} `, number: 1 })
        : { words: `${criterionName} `, number: 0 };
    const key = titleKey(start.words);
    const used = taken
        .map(splitTitle)
        .filter((item) => item && titleKey(item.words) === key)
        .map((item) => item.number);
    return `${start.words}${Math.max(start.number, ...used) + 1}`;
}

// Each new or renamed task whose name another task of its term has, by the
// names the save leaves: { ref: message }. Two old tasks that already had one
// name aren't marked, and of two tasks just given one name, both are.
// recordTasks: getRecordTasks'.
export function getRepeatedTitles(recordTasks) {
    const named = recordTasks
        .filter((item) => !item.deleted && item.title.trim())
        .map((item) => ({ ...item, title: item.title.trim(), key: titleKey(item.title) }));
    const repeated = {};
    for (const item of named) {
        if (item.title === item.task?.title) continue;
        const other = named.find(
            (each) => each !== item && each.term === item.term && each.key === item.key,
        );
        if (other) {
            repeated[item.ref] = `Another task this term is already named ${other.title}.`;
        }
    }
    return repeated;
}
