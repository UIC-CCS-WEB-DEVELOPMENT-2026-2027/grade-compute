// Semesters as the API sends them (`first`, `second`, `summer`; `2026-2027`)
// and as the screens show them ("First Semester", "2026–2027"). The server
// works out the current semester in Manila time (spec/api.md §5.1).
import { api } from "@/services/api";

const SEMESTER_NAMES = {
    first: "First Semester",
    second: "Second Semester",
    summer: "Summer",
};

// The semesters in a year's order, as the semester picker lists them.
export const SEMESTER_KEYS = Object.keys(SEMESTER_NAMES);

export function getSemesterName(semester) {
    return SEMESTER_NAMES[semester] ?? semester;
}

// "2026-2027" -> "2026–2027" (an en dash, as the screens write a range).
export function formatAcademicYear(academicYear) {
    return String(academicYear ?? "").replace("-", "–");
}

// "First Semester · 2026–2027"
export function formatSemester({ semester, academicYear }) {
    return `${getSemesterName(semester)} · ${formatAcademicYear(academicYear)}`;
}

// One string per semester, for a picker's value or a URL: "first-2026-2027".
export function toSemesterId({ semester, academicYear }) {
    return `${semester}-${academicYear}`;
}

// The reverse of toSemesterId, or null for anything else.
export function parseSemesterId(id) {
    const match = /^(first|second|summer)-(\d{4}-\d{4})$/.exec(String(id ?? ""));
    return match ? { semester: match[1], academicYear: match[2] } : null;
}

// GET /api/semesters/current: { semester, academicYear }.
export async function fetchCurrentSemester({ signal } = {}) {
    const response = await api.get("/semesters/current", { signal });
    return response.data.data;
}
