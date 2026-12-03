// The class record's Summary sheet (spec/roles/professor.md §5, §9, §10,
// §11; T-JM-86, T-JM-87, T-JM-96), read only: each student's term grades and
// final grade (1 decimal, with the grade-scale value and descriptor when the
// rule has them), each course outcome's grade for the course, and with
// attendance on their absences and status for the whole course; with who
// passed each and each outcome's attainment for the course in the footer
// rows. It sorts and highlights as a term's sheet does: the name, each term
// grade, the final grade and Absences headings' menus sort the rows once;
// a grade below the rule's passing grade and a status of Consult or Drop are
// coloured beside their words; rows are banded, and the header rows and the
// names stay in view.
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
import { STATUS_STYLES } from "@/features/professor/lib/recordStyles";
import { getRuleSettings } from "@/lib/ruleSettings";
import { cn } from "@/lib/utils";

const NAME_CELL =
    "sticky left-0 z-10 w-36 max-w-36 truncate border-r border-border px-3 text-left sm:w-52 sm:max-w-52";
const CELL = "h-record-row border-l border-border px-2 whitespace-nowrap";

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
                        className="ml-auto shrink-0"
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
// or "absences", descending }) or null; onSort(sort).
export function SummarySheet({
    rule,
    terms,
    rows,
    footers,
    outcomes,
    withAttendance = false,
    sortBy = null,
    onSort = () => {},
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
            className="relative min-h-0 flex-1 overflow-auto rounded-lg border border-border"
        >
            <table className="border-separate border-spacing-0 type-small">
                <thead className="sticky top-0 z-20 bg-card">
                    <tr>
                        <th
                            scope="col"
                            rowSpan={2}
                            aria-sort={ariaSort(sortBy, "name")}
                            className={cn(CELL, NAME_CELL, "z-30 border-b bg-muted font-semibold")}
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
                                className={cn(CELL, "border-b bg-card font-semibold")}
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
                            <th
                                scope="colgroup"
                                colSpan={outcomes.length}
                                className={cn(
                                    CELL,
                                    "border-b border-l-input bg-muted font-semibold",
                                )}
                            >
                                Course outcomes, for the course
                            </th>
                        )}
                        {withAttendance && (
                            <th
                                scope="colgroup"
                                colSpan={2}
                                className={cn(
                                    CELL,
                                    "border-b border-l-input bg-record-attendance font-semibold",
                                )}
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
                                        className={cn(CELL, "border-b bg-card font-semibold")}
                                    >
                                        {label}
                                    </th>
                                )),
                            )}
                        {outcomes.map((outcome, index) => (
                            <th
                                key={outcome.label}
                                scope="col"
                                className={cn(
                                    CELL,
                                    "border-b bg-muted font-semibold",
                                    index === 0 && "border-l-input",
                                )}
                            >
                                {outcome.label}
                            </th>
                        ))}
                        {withAttendance && (
                            <>
                                <th
                                    scope="col"
                                    aria-sort={ariaSort(sortBy, "absences")}
                                    className={cn(
                                        CELL,
                                        "border-b border-l-input bg-record-attendance font-semibold",
                                    )}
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
                                <th
                                    scope="col"
                                    className={cn(
                                        CELL,
                                        "border-b bg-record-attendance font-semibold",
                                    )}
                                >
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
                    {rows.map(({ entry, summary, attendance }, index) => {
                        const band = index % 2 === 1 && "record-band";
                        return (
                            <tr key={entry.id}>
                                <th
                                    scope="row"
                                    title={entry.name}
                                    className={cn(
                                        CELL,
                                        NAME_CELL,
                                        "border-t bg-card font-normal",
                                        band,
                                    )}
                                >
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
                                                    "border-t bg-card text-right tabular-nums",
                                                    below ? "bg-warning-soft font-semibold" : band,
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
                                        className={cn(
                                            CELL,
                                            "border-t bg-muted text-right tabular-nums",
                                            outcome === 0 && "border-l-input",
                                            band,
                                        )}
                                    >
                                        {formatSheetNumber(grade)}
                                    </td>
                                ))}
                                {withAttendance && (
                                    <>
                                        <td
                                            className={cn(
                                                CELL,
                                                "border-t border-l-input bg-record-attendance text-right tabular-nums",
                                                band,
                                            )}
                                        >
                                            {formatSheetNumber(attendance.absences)}
                                        </td>
                                        <td
                                            className={cn(
                                                CELL,
                                                "border-t bg-record-attendance",
                                                STATUS_STYLES[attendance.status] ?? band,
                                            )}
                                        >
                                            {attendance.status}
                                        </td>
                                    </>
                                )}
                            </tr>
                        );
                    })}
                </tbody>
                {rows.length > 0 && (
                    <tfoot>
                        <tr>
                            <th
                                scope="row"
                                className={cn(CELL, NAME_CELL, "border-t-2 bg-card font-semibold")}
                            >
                                Official grades only.
                            </th>
                            <td colSpan={width - 1} className="border-t-2 border-border" />
                        </tr>
                        {footerRows.map(([row, label]) => (
                            <tr key={row}>
                                <th
                                    scope="row"
                                    className={cn(CELL, NAME_CELL, "bg-card font-semibold")}
                                >
                                    {label}
                                </th>
                                {groups.flatMap(([key]) =>
                                    parts.map(([part]) => (
                                        <td
                                            key={`${key}-${part}`}
                                            className={cn(CELL, "bg-muted text-right")}
                                        >
                                            {part === "grade"
                                                ? passText(row, footers.pass[key])
                                                : ""}
                                        </td>
                                    )),
                                )}
                                {footers.outcomes.map((item, index) => (
                                    <td
                                        key={item.label}
                                        className={cn(
                                            CELL,
                                            "bg-muted text-right",
                                            index === 0 && "border-l-input",
                                        )}
                                    >
                                        {outcomeText(row, item)}
                                    </td>
                                ))}
                                {withAttendance && <td colSpan={2} className="border-l-input" />}
                            </tr>
                        ))}
                        {!outcomes.length && (
                            <tr>
                                <td colSpan={width} className={cn(CELL, "text-muted-foreground")}>
                                    No course outcomes yet. Mark criteria as course outcomes in
                                    Class settings.
                                </td>
                            </tr>
                        )}
                    </tfoot>
                )}
            </table>
        </div>
    );
}
