// The class record's Summary sheet with what it shows worked out
// (spec/roles/professor.md §5, §9, §10): each student's term and final grades,
// outcomes and absences for the whole course, and who passed. Only drawn while
// the Summary sheet is open, so a term's sheet doesn't wait for it (T-JM-200).
import { useMemo } from "react";
import { SummarySheet } from "@/features/professor/components/SummarySheet";
import { getAttainment } from "@/features/professor/lib/outcomes";
import { getSummaryRow } from "@/features/professor/lib/record";
import { getStudentAttendance } from "@/features/professor/lib/recordAttendance";
import { applyOrder, sortOrder, sortRows } from "@/features/professor/lib/recordShortcuts";
import { getPassSummary } from "@/lib/passSummary";

// schoolClass: the class. terms: its terms. outcomes: its course outcomes.
// entries: useRecordRows'. sessions: every session of the class; edits and
// savedMarks: their marks. order: the students' ids as the last sort left them,
// or undefined; sortBy: that sort, or null. onSort(sort, order). withCorner: the
// bar is hidden, so the corner makes room for what stands there (RecordCorner).
export function RecordSummary({
    schoolClass,
    terms,
    outcomes,
    entries,
    sessions,
    edits,
    savedMarks,
    order,
    sortBy,
    onSort,
    withCorner,
}) {
    const { rule, gradingPeriods, attendance: settings } = schoolClass;
    const termKeys = useMemo(() => terms.map((term) => term.key), [terms]);
    // By name, with what each column sorts by.
    const rows = useMemo(
        () =>
            sortRows(
                entries.map((entry) => {
                    const summary = getSummaryRow(entry, rule, gradingPeriods, outcomes);
                    const attendance = settings
                        ? getStudentAttendance(entry.id, sessions, edits, savedMarks, settings)
                        : null;
                    return {
                        id: entry.id,
                        entry,
                        summary,
                        attendance,
                        name: entry.name,
                        final: summary.final.grade,
                        absences: attendance?.absences ?? null,
                        ...Object.fromEntries(
                            termKeys.map((term) => [term, summary.terms[term].grade]),
                        ),
                    };
                }),
                { by: "name", descending: false },
            ),
        [entries, rule, gradingPeriods, outcomes, settings, sessions, edits, savedMarks, termKeys],
    );
    const footers = useMemo(
        () => ({
            pass: Object.fromEntries(
                [...termKeys, "final"].map((key) => [
                    key,
                    getPassSummary(entries, rule, key, gradingPeriods),
                ]),
            ),
            outcomes: getAttainment(entries, rule, outcomes, "course", termKeys),
        }),
        [entries, rule, gradingPeriods, outcomes, termKeys],
    );
    return (
        <SummarySheet
            withAttendance={Boolean(settings)}
            rule={rule}
            terms={terms}
            outcomes={outcomes}
            rows={applyOrder(rows, order)}
            footers={footers}
            sortBy={sortBy}
            onSort={(sort) => onSort(sort, sortOrder(rows, sort))}
            withCorner={withCorner}
        />
    );
}
