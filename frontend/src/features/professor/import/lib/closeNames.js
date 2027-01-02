// Names that are close but not the same: a middle initial more, an accent less,
// one letter wrong (spec/roles/professor.md §12). Close names are only
// suggested to the professor, never matched by themselves.
const SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv"]);

// "Dela Peña, Ana M. Jr." -> ["dela", "pena", "ana", "m"]
function getWords(name) {
    return String(name ?? "")
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .split(/[^\p{L}]+/u)
        .filter((word) => word && !SUFFIXES.has(word));
}

const toKey = (words) => [...words].sort().join(" ");
const isInitial = (word) => word.length === 1;

// How many letters must change to make one word the other (at most: limit + 1).
function countEdits(a, b, limit) {
    if (Math.abs(a.length - b.length) > limit) return limit + 1;
    let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let row = 1; row <= a.length; row += 1) {
        const current = [row];
        for (let column = 1; column <= b.length; column += 1) {
            current[column] = Math.min(
                previous[column] + 1,
                current[column - 1] + 1,
                previous[column - 1] + (a[row - 1] === b[column - 1] ? 0 : 1),
            );
        }
        previous = current;
    }
    return previous[b.length];
}

// The words of each that the other doesn't have.
function removeShared(a, b) {
    const left = [...b];
    const onlyInA = a.filter((word) => {
        const at = left.indexOf(word);
        if (at !== -1) left.splice(at, 1);
        return at === -1;
    });
    return [onlyInA, left];
}

// Whether the shorter name's other words are all initials of the longer one's:
// "Santos, A." and "Ana Santos".
const areInitials = (shorter, longer) =>
    shorter.every((word) => isInitial(word) && longer.some((other) => other.startsWith(word)));

// How close two names are: 0 for the closest, higher for less, null when they
// aren't close.
export function getCloseness(nameA, nameB) {
    const a = getWords(nameA);
    const b = getWords(nameB);
    if (a.length < 2 || b.length < 2) return toKey(a) === toKey(b) && a.length ? 0 : null;
    if (toKey(a) === toKey(b)) return 0;
    const withoutInitials = (words) => words.filter((word) => !isInitial(word));
    const longA = withoutInitials(a);
    const longB = withoutInitials(b);
    if (longA.length >= 2 && toKey(longA) === toKey(longB)) return 1;
    // "Dela Cruz" and "De la Cruz".
    const letters = (words) => [...words.join("")].sort().join("");
    if (letters(a) === letters(b)) return 1;

    const [onlyA, onlyB] = removeShared(a, b);
    const hasShared = longA.some((word) => word.length >= 3 && b.includes(word));
    if (!hasShared) return null;
    if (!onlyA.length || !onlyB.length) return 2;
    if (areInitials(onlyA, onlyB) || areInitials(onlyB, onlyA)) return 3;
    const [restA, restB] = removeShared(longA, longB);
    if (restA.length !== 1 || restB.length !== 1) return null;
    const limit = Math.min(restA[0].length, restB[0].length) >= 5 ? 2 : 1;
    return countEdits(restA[0], restB[0], limit) <= limit ? 4 : null;
}
