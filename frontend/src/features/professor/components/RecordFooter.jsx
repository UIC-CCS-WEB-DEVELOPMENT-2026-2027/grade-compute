// The class record sheet's footer rows (spec/roles/professor.md §9, §11): who
// passed, under the term grade, and each course outcome's attainment, under its
// criterion; from the official grades only.
import { memo } from "react";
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

// layout: getGridLayout. footers: { pass, outcomes }. note: said in the
// Attainment row's place, without outcomes. parts: the columns to draw.
// rowIndex: the first row's place in the whole sheet. focus and bounds: the
// selection's (RecordGrid), or null while it's all above the footer.
export const RecordFooter = memo(function RecordFooter({
    layout,
    footers,
    note,
    parts,
    rowIndex,
    focus,
    bounds,
}) {
    const footerRows = layout.rows.filter((row) => FOOTER_ROWS.includes(row));
    if (!footerRows.length) return null;
    const total = layout.columns.length;
    const drawCell = (row, index) => {
        const column = layout.columns[index];
        const cell = { row, column: column.key };
        if (!cellKind(layout, cell)) return <td key={column.key} className={cn(CELL, "bg-card")} />;
        const isName = column.kind === "name";
        const isChosen = focus?.row === row && focus.column === column.key;
        const place = layout.rowAt.get(row);
        return (
            <RecordCell
                key={column.key}
                as={isName ? "th" : "td"}
                scope={isName ? "row" : undefined}
                cell={cell}
                index={index}
                readOnly
                chosen={isChosen}
                tabStop={isChosen}
                selected={
                    bounds !== null &&
                    place >= bounds.top &&
                    place <= bounds.bottom &&
                    index >= bounds.left &&
                    index <= bounds.right
                }
                className={cn(
                    "truncate font-semibold",
                    isName ? NAME_CELL : "bg-card text-right tabular-nums",
                )}
            >
                {isName ? FOOTER_LABELS[row] : footerText(row, column.source, footers)}
            </RecordCell>
        );
    };
    return (
        <tfoot>
            <tr aria-rowindex={rowIndex}>
                <th
                    scope="row"
                    colSpan={total}
                    className={cn(CELL, "border-t border-t-input bg-muted text-left font-semibold")}
                >
                    <span className="sticky left-2">Official grades only.</span>
                </th>
            </tr>
            {footerRows.map((row, place) => (
                <tr key={row} aria-rowindex={rowIndex + place + 1}>
                    {parts.map((part) =>
                        "index" in part ? (
                            drawCell(row, part.index)
                        ) : (
                            <td
                                key={`gap-${part.from}`}
                                colSpan={part.to - part.from}
                                aria-hidden="true"
                            />
                        ),
                    )}
                </tr>
            ))}
            {note && (
                <tr aria-rowindex={rowIndex + footerRows.length + 1}>
                    <td colSpan={total} className={cn(CELL, "text-record-muted-foreground")}>
                        <span className="sticky left-2">{note}</span>
                    </td>
                </tr>
            )}
        </tfoot>
    );
});
