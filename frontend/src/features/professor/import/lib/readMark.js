// An attendance mark as a class record file has it, and what it means in a class
// (spec/roles/professor.md §12, "Import attendance"). Pure functions.

const WORDS = new Map([
    ["P", "present"],
    ["PRESENT", "present"],
    ["L", "late"],
    ["LATE", "late"],
    ["A", "absent"],
    ["ABSENT", "absent"],
]);
// How the school's sheets count absences.
const SHEET_COUNTS = new Map([
    ["0", "present"],
    ["0.5", "late"],
    ["1", "absent"],
]);

// { key, text }, or null for an empty cell. The key is the same for one mark typed
// in several ways: 0.5 and ".50", "x" and "X".
export function readMark(cell) {
    const text = String(cell?.value ?? "").trim();
    if (!text) return null;
    const isNumber = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text);
    return { key: isNumber ? String(Number(text)) : text.toUpperCase(), text };
}

// Whether a mark is the count the record shows for a saved one. A downloaded file
// has that count, also where the class counts a late as an absence.
export function isSavedCount({ key }, count) {
    return key === String(count);
}

// What a mark means: { status, sheet, own }. status is null when nothing says, or
// when the sheets' count (sheet) and the class's own (own) say different things.
// settings: the class's attendance settings.
export function getMeaning({ key }, { lateWeight, absentWeight }) {
    const word = WORDS.get(key);
    if (word) return { status: word };
    if (key === "0") return { status: "present" };
    const sheet = SHEET_COUNTS.get(key) ?? null;
    const own = [
        key === String(lateWeight) && "late",
        key === String(absentWeight) && "absent",
    ].filter(Boolean);
    if (sheet && (!own.length || own.includes(sheet))) return { status: sheet };
    if (!sheet && own.length === 1) return { status: own[0] };
    return { status: null, sheet, own: own[0] ?? null };
}
