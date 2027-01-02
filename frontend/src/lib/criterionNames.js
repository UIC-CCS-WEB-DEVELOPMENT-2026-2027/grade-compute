// Comparing the names of criteria, in a rule and in a class record file
// (spec/roles/professor.md §12).

// "Quizzes" and "Quiz", "Activities" and "Activity", "Examination" and "Exam".
const toSimple = (word) =>
    word
        .replace(/zzes$/, "z")
        .replace(/ies$/, "y")
        .replace(/^examinations?$/, "exam")
        .replace(/^laborator(?:y|ies)$/, "lab")
        .replace(/s$/, "");

// A name's words, without capitals, plurals and signs.
export function getNameWords(name) {
    return String(name ?? "")
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .map(toSimple);
}

// What two names share when they mean one criterion: "Written Works" and
// "Written work", "CO 1" and "CO1".
export const criterionNameKey = (name) => getNameWords(name).join("");
