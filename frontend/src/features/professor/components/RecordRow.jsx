// One student's row of the class record's sheet (spec/roles/professor.md §5,
// §11): the name, the scores, the computed columns, and with attendance on the
// marks, the absences and the status.
import { RecordCell } from "@/features/professor/components/RecordCell";
import { formatSheetNumber } from "@/features/professor/lib/record";
import { cellKind } from "@/features/professor/lib/recordGrid";
import { CELL, NAME_CELL, STATUS_STYLES } from "@/features/professor/lib/recordStyles";
import { cn } from "@/lib/utils";

// grid: what RecordGrid knows. row: { entry, values (the computed columns'),
// attendance ({ absences, status }) }. index: its place in the order shown.
export function RecordRow({ grid, row: { entry, values, attendance }, index }) {
    const { layout, termIndex, passingGrade, styled, read, present, withTip } = grid;
    const band = index % 2 === 1;
    const termGrade = values[termIndex];
    const below = termGrade !== null && termGrade !== undefined && termGrade < passingGrade;
    return (
        <tr>
            {layout.columns.map((column) => {
                const cell = { row: entry.id, column: column.key };
                const kind = cellKind(layout, cell);
                if (column.kind === "name") {
                    return (
                        <RecordCell
                            grid={grid}
                            key="name"
                            cell={cell}
                            as="th"
                            scope="row"
                            title={entry.name}
                            tone="bg-card"
                            band={band}
                            className={cn(NAME_CELL, "font-normal")}
                        >
                            {entry.name}
                        </RecordCell>
                    );
                }
                if (!kind) {
                    return (
                        <td
                            key={column.key}
                            className={cn(
                                CELL,
                                column.kind === "add"
                                    ? "w-8 min-w-8 bg-secondary px-0"
                                    : "w-10 min-w-10 bg-muted px-0",
                                styled(column).line,
                            )}
                        />
                    );
                }
                if (column.kind === "computed") {
                    const value = values[column.index];
                    const isBelow = column.index === termIndex && below;
                    return (
                        <RecordCell
                            grid={grid}
                            key={column.key}
                            cell={cell}
                            tone="bg-muted"
                            band={band}
                            ownColour={isBelow}
                            className={cn(
                                "text-right tabular-nums",
                                styled(column).line,
                                isBelow && "bg-warning-soft font-semibold",
                            )}
                        >
                            {formatSheetNumber(value)}
                            {isBelow && <span className="sr-only"> Below passing</span>}
                        </RecordCell>
                    );
                }
                if (column.kind === "absences") {
                    return (
                        <RecordCell
                            grid={grid}
                            key="absences"
                            cell={cell}
                            tone="bg-record-attendance"
                            band={band}
                            className={cn("text-right tabular-nums", styled(column).line)}
                        >
                            {formatSheetNumber(attendance.absences)}
                        </RecordCell>
                    );
                }
                if (column.kind === "status") {
                    return (
                        <RecordCell
                            grid={grid}
                            key="status"
                            cell={cell}
                            tone="bg-record-attendance"
                            band={band}
                            ownColour={Boolean(STATUS_STYLES[attendance.status])}
                            className={STATUS_STYLES[attendance.status]}
                        >
                            {attendance.status}
                        </RecordCell>
                    );
                }
                return (
                    <RecordCell
                        grid={grid}
                        key={column.key}
                        cell={cell}
                        tone={styled(column).tone ?? "bg-card"}
                        band={band}
                        className={cn(
                            "text-center tabular-nums",
                            styled(column).line,
                            (kind === "locked" || present(cell)) && "text-record-muted-foreground",
                            kind === "locked" && "line-through",
                        )}
                    >
                        {withTip(cell, read(cell))}
                    </RecordCell>
                );
            })}
        </tr>
    );
}
