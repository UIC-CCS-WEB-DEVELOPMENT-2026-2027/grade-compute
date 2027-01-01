// Which term each sheet of a class record file goes to (spec/roles/professor.md
// §12, "Import tasks and scores"). Pure functions.

// A term whose sheets aren't imported.
export const NO_TERM = "none";

// "Prelim", or "Grades, Prelim" when a sheet has several terms side by side.
const nameOf = ({ sheet, parts }, part) =>
    parts.length > 1 && part.term ? `${sheet.name}, ${part.term.name}` : sheet.name;

// A list of names beside a small table can look like a class record. It is left
// out beside a sheet that surely is one.
const isDoubtful = ({ unsure }) => unsure.includes("tasks");

// The term a part says it is for, or null when that isn't clear.
function guessTerm(part, parts, terms) {
    if (terms.length === 1) return parts.length === 1 ? terms[0].key : null;
    const names = new Set(parts.map((item) => item.part.term?.name).filter(Boolean));
    // Four quarters don't fit three terms.
    if (!part.term || names.size > terms.length) return null;
    return terms[part.term.order - 1]?.key ?? null;
}

// records: findClassRecords'. terms: the class's. closedTerms: the keys of the
// finalized ones. chosen: what the professor picked, { [part id]: term key or
// NO_TERM }. Returns:
//   parts   [{ id, name, sheet, part, term, state }]. state is "ready",
//           "finalized" (that term can't take it), "unclear" (the professor
//           picks), "skipped" (they picked not to import it) or "doubtful" (left
//           out until they pick a term)
//   unused  the names of the sheets with no tasks and students
export function matchTerms(records, { terms, closedTerms = [] }, chosen = {}) {
    const parts = records.flatMap((record) =>
        record.parts.map((part, index) => ({
            id: `${record.sheet.name}#${index}`,
            name: nameOf(record, part),
            sheet: record.sheet,
            part,
        })),
    );
    const hasSure = parts.some(({ part }) => !isDoubtful(part));
    const isLeftOut = ({ id, part }) => hasSure && isDoubtful(part) && !chosen[id];
    const offered = parts.filter((item) => !isLeftOut(item));
    const taken = new Set();
    const picked = new Map();
    for (const { id } of parts) {
        const term = chosen[id];
        if (!term) continue;
        // Two sheets can't be one term.
        if (term !== NO_TERM && taken.has(term)) continue;
        taken.add(term);
        picked.set(id, term);
    }
    const guesses = parts.map((item) =>
        picked.has(item.id) || isLeftOut(item) ? null : guessTerm(item.part, offered, terms),
    );
    const isOnlyOne = (term) =>
        !taken.has(term) && guesses.filter((guess) => guess === term).length === 1;

    return {
        parts: parts.map((item, index) => {
            const guess = guesses[index];
            const term = picked.get(item.id) ?? (guess && isOnlyOne(guess) ? guess : null);
            if (term === NO_TERM) return { ...item, term: null, state: "skipped" };
            if (term === null) {
                return { ...item, term, state: isLeftOut(item) ? "doubtful" : "unclear" };
            }
            return { ...item, term, state: closedTerms.includes(term) ? "finalized" : "ready" };
        }),
        unused: records.filter(({ parts: found }) => !found.length).map(({ sheet }) => sheet.name),
    };
}
