// The class record's Summary sheet (spec/roles/professor.md §5, §9, §10,
// §11; T-JM-86, T-JM-87, T-JM-96, T-JM-200), read only: each student's term grades and
// final grade (1 decimal, with the grade-scale value and descriptor when the
// rule has them), each course outcome's grade for the course, and with
// attendance on their absences and status for the whole course; with who
// passed each and each outcome's attainment for the course in the footer
// rows. It sorts and highlights as a term's sheet does: the name, each term
// grade, the final grade and Absences headings' menus sort the rows once;
// a grade below the rule's passing grade and a status of Consult or Drop are
// coloured beside their words. It looks as a term's sheet does
// (lib/recordStyles.js), and the header rows and the names stay in view.
import { ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatSheetNumber } from "@/features/professor/lib/record";
import {
    CELL,
    COMPUTED_CELL,
    NAME_CELL,
    NAME_WIDTH,
    STATUS_STYLES,
} from "@/features/professor/lib/recordStyles";
import { getRuleSettings } from "@/lib/ruleSettings";
import { cn } from "@/lib/utils";

const HEADING = cn(CELL, "bg-muted text-left font-semibold");
const NAME = cn(CELL, NAME_CELL, NAME_WIDTH, "max-w-36 sm:max-w-52");
const FOOTER = cn(CELL, "bg-card text-right font-semibold tabular-nums");

// A heading's sorting menu. by: what it sorts; words: [ascending, descending].
function SortMenu({ label, by, words, sortBy, onSort }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Menu for ${label}`}
                        className="ml-auto shrink-0 text-record-muted-foreground"
                    />
                }
            >
                <ChevronDownIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-auto">
                <DropdownMenuGroup>
                    {words.map((word, index) => (
                        <DropdownMenuItem
                            key={word}
                            onClick={() => onSort({ by, descending: index === 1 })}
                        >
                            {word}
                            {sortBy?.by === by && sortBy.descending === (index === 1) && (
                                <span className="sr-only"> (sorted this way)</span>
                            )}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

const ariaSort = (sortBy, by) =>
    sortBy?.by === by ? (sortBy.descending ? "descending" : "ascending") : undefined;

// terms: the class's terms ({ key, label }). rows: [{ entry, summary
// (getSummaryRow), attendance ({ absences, status } for the course, or null) }]
// in the order shown. footers: { pass: { term or "final": summary }, outcomes:
// [attainment] }. outcomes: the class's course outcomes. withAttendance: the
// class takes it. sortBy: the last sort ({ by: "name", a term's key, "final"
// or "absences", descending }) or null; onSort(sort). withCorner: the bar is
// hidden, so "Student" and its menu stand under what's in the corner, where
// Save can't cover them (T-JM-201).
export function SummarySheet({
    rule,
    terms,
    rows,
    footers,
    outcomes,
    withAttendance = false,
    sortBy = null,
    onSort = () => {},
    withCorner = false,
}) {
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
    const gradeWords = ["Sort lowest first", "Sort highest first"];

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
    const footerRows = [
        ["passed", "Passed"],
        ["failed", "Failed"],
        ["rate", "Pass rate"],
        ...(outcomes.length ? [["attained", "Attainment"]] : []),
    ];

    return (
        <div
            role="region"
            aria-label="Summary sheet"
            tabIndex={-1}
            className="relative isolate min-h-0 flex-1 overflow-auto"
        >
            <table className="border-separate border-spacing-0 type-small">
                <thead className="sticky top-0 z-20">
                    <tr>
                        <th
                            scope="col"
                            rowSpan={2}
                            aria-sort={ariaSort(sortBy, "name")}
                            className={cn(
                                NAME,
                                "z-30 font-semibold",
                                withCorner && "pt-9 align-bottom tap:pt-12",
                            )}
                        >
                            <span className="flex items-center gap-1">
                                Student
                                <SortMenu
                                    label="Student"
                                    by="name"
                                    words={["Sort A to Z", "Sort Z to A"]}
                                    sortBy={sortBy}
                                    onSort={onSort}
                                />
                            </span>
                        </th>
                        {groups.map(([key, label]) => (
                            <th
                                key={key}
                                scope={parts.length > 1 ? "colgroup" : "col"}
                                colSpan={parts.length}
                                rowSpan={parts.length > 1 ? 1 : 2}
                                aria-sort={parts.length > 1 ? undefined : ariaSort(sortBy, key)}
                                className={HEADING}
                            >
                                <span className="flex items-center gap-1">
                                    {label}
                                    <SortMenu
                                        label={label}
                                        by={key}
                                        words={gradeWords}
                                        sortBy={sortBy}
                                        onSort={onSort}
                                    />
                                </span>
                            </th>
                        ))}
                        {outcomes.length > 0 && (
                            <th scope="colgroup" colSpan={outcomes.length} className={HEADING}>
                                Course outcomes, for the course
                            </th>
                        )}
                        {withAttendance && (
                            <th scope="colgroup" colSpan={2} className={HEADING}>
                                Attendance, for the course
                            </th>
                        )}
                    </tr>
                    <tr>
                        {parts.length > 1 &&
                            groups.flatMap(([key]) =>
                                parts.map(([part, label]) => (
                                    <th key={`${key}-${part}`} scope="col" className={HEADING}>
                                        {label}
                                    </th>
                                )),
                            )}
                        {outcomes.map((outcome) => (
                            <th key={outcome.label} scope="col" className={HEADING}>
                                {outcome.label}
                            </th>
                        ))}
                        {withAttendance && (
                            <>
                                <th
                                    scope="col"
                                    aria-sort={ariaSort(sortBy, "absences")}
                                    className={HEADING}
                                >
                                    <span className="flex items-center gap-1">
                                        Absences
                                        <SortMenu
                                            label="Absences"
                                            by="absences"
                                            words={["Sort fewest first", "Sort most first"]}
                                            sortBy={sortBy}
                                            onSort={onSort}
                                        />
                                    </span>
                                </th>
                                <th scope="col" className={HEADING}>
                                    Status
                                </th>
                            </>
                        )}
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
                            <th scope="row" title={entry.name} className={cn(NAME, "font-normal")}>
                                {entry.name}
                            </th>
                            {groups.flatMap(([key]) =>
                                parts.map(([part]) => {
                                    const grade = pick(summary, key).grade;
                                    const below =
                                        part === "grade" &&
                                        grade !== null &&
                                        grade !== undefined &&
                                        grade < settings.passingGrade;
                                    return (
                                        <td
                                            key={`${key}-${part}`}
                                            className={cn(
                                                CELL,
                                                "bg-card text-right tabular-nums",
                                                below && "bg-warning-soft font-semibold",
                                            )}
                                        >
                                            {formatSheetNumber(pick(summary, key)[part])}
                                            {below && (
                                                <span className="sr-only"> Below passing</span>
                                            )}
                                        </td>
                                    );
                                }),
                            )}
                            {summary.outcomes.map((grade, outcome) => (
                                <td
                                    key={outcome}
                                    className={cn(CELL, COMPUTED_CELL, "text-right tabular-nums")}
                                >
                                    {formatSheetNumber(grade)}
                                </td>
                            ))}
                            {withAttendance && (
                                <>
                                    <td
                                        className={cn(
                                            CELL,
                                            COMPUTED_CELL,
                                            "text-right tabular-nums",
                                        )}
                                    >
                                        {formatSheetNumber(attendance.absences)}
                                    </td>
                                    <td
                                        className={cn(
                                            CELL,
                                            COMPUTED_CELL,
                                            STATUS_STYLES[attendance.status],
                                        )}
                                    >
                                        {attendance.status}
                                    </td>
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
                                colSpan={width}
                                className={cn(HEADING, "border-t border-t-input")}
                            >
                                <span className="sticky left-2">Official grades only.</span>
                            </th>
                        </tr>
                        {footerRows.map(([row, label]) => (
                            <tr key={row}>
                                <th scope="row" className={cn(NAME, "font-semibold")}>
                                    {label}
                                </th>
                                {groups.flatMap(([key]) =>
                                    parts.map(([part]) => (
                                        <td key={`${key}-${part}`} className={FOOTER}>
                                            {part === "grade"
                                                ? passText(row, footers.pass[key])
                                                : ""}
                                        </td>
                                    )),
                                )}
                                {footers.outcomes.map((item) => (
                                    <td key={item.label} className={FOOTER}>
                                        {outcomeText(row, item)}
                                    </td>
                                ))}
                                {withAttendance && <td colSpan={2} className={CELL} />}
                            </tr>
                        ))}
                        {!outcomes.length && (
                            <tr>
                                <td
                                    colSpan={width}
                                    className={cn(CELL, "text-record-muted-foreground")}
                                >
                                    <span className="sticky left-2">
                                        No course outcomes yet. Mark criteria as course outcomes in
                                        Class settings.
                                    </span>
                                </td>
                            </tr>
                        )}
                    </tfoot>
                )}
            </table>
        </div>
    );
}
