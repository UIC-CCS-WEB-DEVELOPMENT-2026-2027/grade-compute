// The class records in a file, ready to be matched with a class
// (spec/roles/professor.md §12).
import { findClassRecords, openPart } from "@/lib/spreadsheet/findClassRecord";
import { findStepsAfter } from "@/lib/spreadsheet/findGrade";

// Where a student's term grade is: its column, and the later ones that only
// round it or look it up.
function findGradeColumns(workbook, sheet, part) {
    if (!part.grade) return [];
    const { column } = part.grade;
    if (!part.hasFormulas) return [column];
    const { rowFormulas } = openPart(workbook, sheet, part);
    return [column, ...findStepsAfter(workbook, sheet, rowFormulas, column).columns];
}

// findClassRecords' list, each part with its gradeColumns. answers: what the
// professor showed (Show where things are).
export function readRecords(workbook, answers = {}) {
    return findClassRecords(workbook, answers).map((record) => ({
        ...record,
        parts: record.parts.map((part) => ({
            ...part,
            gradeColumns: findGradeColumns(workbook, record.sheet, part),
        })),
    }));
}
