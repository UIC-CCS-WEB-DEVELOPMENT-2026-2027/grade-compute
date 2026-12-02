// The class record's Summary sheet (spec/roles/professor.md §5, §9, §10,
// T-JM-86, T-JM-87), read only: each student's term grades and final grade (1
// decimal, with the grade-scale value and descriptor when the rule has them),
// each course outcome's grade for the course, and with attendance on their
// absences and status for the whole course; with who passed each and each
// outcome's attainment for the course in the footer rows.
import { formatSheetNumber } from "@/features/professor/lib/record";
import { getRuleSettings } from "@/lib/ruleSettings";
import { cn } from "@/lib/utils";

const NAME_CELL = "sticky left-0 z-10 w-40 min-w-40 border-r border-border px-3 py-2 text-left";
const CELL = "border-l border-border px-2 py-2";

// terms: the class's terms ({ key, label }). rows: [{ entry, summary
// (getSummaryRow), attendance ({ absences, status } for the course, or null) }].
// footers: { pass: { term or "final": summary }, outcomes: [attainment] }.
// outcomes: the class's course outcomes. withAttendance: the class takes it.
export function SummarySheet({ rule, terms, rows, footers, outcomes, withAttendance = false }) {
    const settings = getRuleSettings(rule);
    const parts = [
        ["grade", "Grade"],
        ...(settings.gradeScale.length ? [["scale", "Scale"]] : []),
        ...(settings.descriptors.length ? [["descriptor", "Descriptor"]] : []),
    ];
    const groups = [
        ...terms.map((term) => [term.key, `${term.label} grade`]),
        ["final", "Final grade"],
    ];
    const pick = (summary, key) => (key === "final" ? summary.final : summary.terms[key]);
    const width = 1 + groups.length * parts.length + outcomes.length + (withAttendance ? 2 : 0);

    const passText = (row, summary) => {
        if (row === "passed") return String(summary.passed);
        if (row === "failed") return String(summary.failed);
        if (row === "rate") return summary.rate === null ? "no grades yet" : `${summary.rate}%`;
        return "";
    };
    const outcomeText = (row, item) => {
        if (row === "passed") return `${item.passed} at or above`;
        if (row === "failed") return `${item.below} below`;
        if (row === "rate") return item.rate === null ? "no grades yet" : `${item.rate}%`;
        if (item.rate === null) return "";
        return item.attained ? "Attained" : "Not attained";
    };

    return (
        <div
            role="region"
            aria-label="Summary sheet"
            tabIndex={-1}
            className="relative max-h-record-sheet overflow-auto rounded-lg border border-border"
        >
            <table className="border-separate border-spacing-0 type-small">
                <thead className="sticky top-0 z-20 bg-muted">
                    <tr>
                        <th
                            scope="col"
                            rowSpan={2}
                            className={cn(NAME_CELL, "z-30 bg-muted font-semibold")}
                        >
                            Student
                        </th>
                        {groups.map(([key, label]) => (
                            <th
                                key={key}
                                scope={parts.length > 1 ? "colgroup" : "col"}
                                colSpan={parts.length}
                                rowSpan={parts.length > 1 ? 1 : 2}
                                className={cn(CELL, "border-b font-semibold")}
                            >
                                {label}
                            </th>
                        ))}
                        {outcomes.length > 0 && (
                            <th
                                scope="colgroup"
                                colSpan={outcomes.length}
                                className={cn(CELL, "border-b font-semibold")}
                            >
                                Course outcomes, for the course
                            </th>
                        )}
                        {withAttendance && (
                            <th
                                scope="colgroup"
                                colSpan={2}
                                className={cn(CELL, "border-b font-semibold")}
                            >
                                Attendance, for the course
                            </th>
                        )}
                    </tr>
                    <tr>
                        {parts.length > 1 &&
                            groups.flatMap(([key]) =>
                                parts.map(([part, label]) => (
                                    <th
                                        key={`${key}-${part}`}
                                        scope="col"
                                        className={cn(CELL, "font-semibold")}
                                    >
                                        {label}
                                    </th>
                                )),
                            )}
                        {outcomes.map((outcome) => (
                            <th
                                key={outcome.label}
                                scope="col"
                                className={cn(CELL, "font-semibold")}
                            >
                                {outcome.label}
                            </th>
                        ))}
                        {withAttendance &&
                            ["Absences", "Status"].map((label) => (
                                <th key={label} scope="col" className={cn(CELL, "font-semibold")}>
                                    {label}
                                </th>
                            ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 && (
                        <tr>
                            <td colSpan={width} className="px-3 py-4 text-muted-foreground">
                                Students show here once they join the class.
                            </td>
                        </tr>
                    )}
                    {rows.map(({ entry, summary, attendance }) => (
                        <tr key={entry.id}>
                            <th
                                scope="row"
                                className={cn(
                                    NAME_CELL,
                                    "border-t bg-card font-normal wrap-anywhere",
                                )}
                            >
                                {entry.name}
                            </th>
                            {groups.flatMap(([key]) =>
                                parts.map(([part]) => (
                                    <td
                                        key={`${key}-${part}`}
                                        className={cn(CELL, "border-t text-right tabular-nums")}
                                    >
                                        {formatSheetNumber(pick(summary, key)[part])}
                                    </td>
                                )),
                            )}
                            {summary.outcomes.map((grade, index) => (
                                <td
                                    key={index}
                                    className={cn(CELL, "border-t text-right tabular-nums")}
                                >
                                    {formatSheetNumber(grade)}
                                </td>
                            ))}
                            {withAttendance && (
                                <>
                                    <td className={cn(CELL, "border-t text-right tabular-nums")}>
                                        {formatSheetNumber(attendance.absences)}
                                    </td>
                                    <td className={cn(CELL, "border-t")}>{attendance.status}</td>
                                </>
                            )}
                        </tr>
                    ))}
                </tbody>
                {rows.length > 0 && (
                    <tfoot>
                        <tr>
                            <th
                                scope="row"
                                className={cn(NAME_CELL, "border-t-2 bg-card font-semibold")}
                            >
                                Official grades only.
                            </th>
                            <td colSpan={width - 1} className="border-t-2 border-border" />
                        </tr>
                        {[
                            ["passed", "Passed"],
                            ["failed", "Failed"],
                            ["rate", "Pass rate"],
                            ["attained", "Attainment"],
                        ].map(([row, label]) => (
                            <tr key={row}>
                                <th scope="row" className={cn(NAME_CELL, "bg-card font-semibold")}>
                                    {label}
                                </th>
                                {groups.flatMap(([key]) =>
                                    parts.map(([part]) => (
                                        <td
                                            key={`${key}-${part}`}
                                            className={cn(CELL, "text-right whitespace-nowrap")}
                                        >
                                            {part === "grade"
                                                ? passText(row, footers.pass[key])
                                                : ""}
                                        </td>
                                    )),
                                )}
                                {footers.outcomes.map((item) => (
                                    <td
                                        key={item.label}
                                        className={cn(CELL, "text-right whitespace-nowrap")}
                                    >
                                        {outcomeText(row, item)}
                                    </td>
                                ))}
                                {withAttendance && <td colSpan={2} />}
                            </tr>
                        ))}
                    </tfoot>
                )}
            </table>
        </div>
    );
}
