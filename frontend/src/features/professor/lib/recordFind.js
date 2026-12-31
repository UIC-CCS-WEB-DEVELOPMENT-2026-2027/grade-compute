// Finding a student in the class record (spec/roles/professor.md §11,
// T-JM-202): the browser's own Find can't see the rows that aren't drawn.

// "Niño, Ana" and "nino,  ana" are the same to Find: capitals, accents and
// extra spaces don't count.
const plain = (text) =>
    String(text ?? "")
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();

// The ids of the rows ([{ id, name }], in the order shown) whose name has what
// was typed; none while nothing is typed.
export function findStudents(rows, text) {
    const wanted = plain(text);
    if (!wanted) return [];
    return rows.filter((row) => plain(row.name).includes(wanted)).map((row) => row.id);
}
