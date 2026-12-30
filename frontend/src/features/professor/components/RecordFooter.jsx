// The class record sheet's footer rows (spec/roles/professor.md §9, §11): who
// passed, under the term grade, and each course outcome's attainment, under its
// criterion; from the official grades only.
import { RecordCell } from "@/features/professor/components/RecordCell";
import { FOOTER_ROWS, cellKind } from "@/features/professor/lib/recordGrid";
import { CELL, NAME_CELL } from "@/features/professor/lib/recordStyles";
import { cn } from "@/lib/utils";

const FOOTER_LABELS = {
    passed: "Passed",
    failed: "Failed",
    rate: "Pass rate",
    attained: "Attainment",
};

// What a footer row shows under a computed column: who passed, under the term
// grade; an outcome's attainment, under its criterion.
function footerText(row, column, footers) {
    if (column.kind === "term") {
        const { passed, failed, rate } = footers.pass;
        if (row === "passed") return String(passed);
        if (row === "failed") return String(failed);
        if (row === "rate") return rate === null ? "no grades yet" : `${rate}%`;
        return "";
    }
    const outcome = column.kind === "criterion" ? footers.outcomes[column.id] : null;
    if (!outcome) return "";
    if (row === "passed") return `${outcome.passed} at or above`;
    if (row === "failed") return `${outcome.below} below`;
    if (row === "rate") return outcome.rate === null ? "no grades yet" : `${outcome.rate}%`;
    if (outcome.rate === null) return "";
    return `${outcome.label}: ${outcome.attained ? "Attained" : "Not attained"}`;
}

// grid: what RecordGrid knows. footers: { pass, outcomes }. outcomesNote: said
// in the Attainment row's place, without outcomes.
export function RecordFooter({ grid, footers, outcomesNote }) {
    const { layout, styled } = grid;
    const footerRows = layout.rows.filter((row) => FOOTER_ROWS.includes(row));
    if (!footerRows.length) return null;
    return (
        <tfoot>
            <tr>
                <th scope="row" className={cn(CELL, NAME_CELL, "border-t-2 bg-card font-semibold")}>
                    Official grades only.
                </th>
                <td colSpan={layout.columns.length - 1} className="border-t-2 border-border" />
            </tr>
            {footerRows.map((row) => (
                <tr key={row}>
                    {layout.columns.map((column) => {
                        const cell = { row, column: column.key };
                        if (column.kind === "name") {
                            return (
                                <RecordCell
                                    grid={grid}
                                    key="name"
                                    cell={cell}
                                    as="th"
                                    scope="row"
                                    className={cn(NAME_CELL, "bg-card font-semibold")}
                                >
                                    {FOOTER_LABELS[row]}
                                </RecordCell>
                            );
                        }
                        if (!cellKind(layout, cell)) {
                            return <td key={column.key} className="border-b border-border" />;
                        }
                        return (
                            <RecordCell
                                grid={grid}
                                key={column.key}
                                cell={cell}
                                tone="bg-muted"
                                className={cn("text-right", styled(column).line)}
                            >
                                {footerText(row, column.source, footers)}
                            </RecordCell>
                        );
                    })}
                </tr>
            ))}
            {outcomesNote && (
                <tr>
                    <td
                        colSpan={layout.columns.length}
                        className={cn(CELL, "text-muted-foreground")}
                    >
                        {outcomesNote}
                    </td>
                </tr>
            )}
        </tfoot>
    );
}
