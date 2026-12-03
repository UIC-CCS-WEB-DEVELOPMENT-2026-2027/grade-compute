// The professor side of the sign-in page's try-it hero (spec/features.md F1,
// T-12): a small class record laid out like the real one
// (spec/roles/professor.md §5): the group row, the Number of items row above
// the task names, a row per student, each one's term grade and status as the
// scores are typed, and the Passed, Failed and Pass rate footer rows.
import { Input } from "@/components/ui/input";
import {
    Table,
    TableBody,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    getProfessorFooter,
    getProfessorRow,
    isEntryInvalid,
    PROFESSOR_GROUPS,
    PROFESSOR_TASKS,
} from "@/features/auth/lib/tryIt";
import { formatGrade } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUS_TEXT = { passing: "Passed", below: "Failed", none: "—" };
const STATUS_STYLE = { passing: "text-success", below: "text-destructive", none: "" };
// The columns before the term grade: the names, then a column per task.
const LEADING_COLUMNS = PROFESSOR_TASKS.length + 1;
const STILL = "hover:bg-transparent";

export function ProfessorTryIt({ students, onScoreChange }) {
    const rows = students.map(getProfessorRow);
    const footer = getProfessorFooter(rows);
    const footerRows = [
        ["Passed", footer.passed],
        ["Failed", footer.failed],
        ["Pass rate", footer.rate === null ? "no grades yet" : `${footer.rate}%`],
    ];

    return (
        <Table aria-label="Example class record">
            <TableHeader>
                <TableRow className={STILL}>
                    <td />
                    {PROFESSOR_GROUPS.map((group) => (
                        <TableHead
                            key={group.id}
                            scope="colgroup"
                            colSpan={
                                PROFESSOR_TASKS.filter((t) => t.criterionId === group.id).length
                            }
                            className="border-l border-border text-center whitespace-normal"
                        >
                            {group.name} {group.weight}%
                        </TableHead>
                    ))}
                    <TableHead
                        scope="col"
                        rowSpan={3}
                        className="border-l border-border text-center whitespace-normal"
                    >
                        Term grade
                    </TableHead>
                    <TableHead scope="col" rowSpan={3} className="text-center">
                        Status
                    </TableHead>
                </TableRow>
                <TableRow className={STILL}>
                    <TableHead
                        scope="row"
                        className="font-normal whitespace-normal text-muted-foreground"
                    >
                        Number of items
                    </TableHead>
                    {PROFESSOR_TASKS.map((task) => (
                        <TableCell
                            key={task.id}
                            className="border-l border-border text-center text-muted-foreground tabular-nums"
                        >
                            {task.maxScore}
                        </TableCell>
                    ))}
                </TableRow>
                <TableRow className={STILL}>
                    <TableHead scope="col">Student</TableHead>
                    {PROFESSOR_TASKS.map((task) => (
                        <TableHead
                            key={task.id}
                            scope="col"
                            className="border-l border-border text-center"
                        >
                            {task.title}
                        </TableHead>
                    ))}
                </TableRow>
            </TableHeader>
            <TableBody>
                {students.map((student, index) => (
                    <TableRow key={student.id} className={STILL}>
                        <TableHead scope="row" className="font-normal">
                            {student.name}
                        </TableHead>
                        {PROFESSOR_TASKS.map((task) => {
                            const value = student.scores[task.id];
                            return (
                                <TableCell key={task.id} className="border-l border-border px-1">
                                    <Input
                                        className="w-14 px-1 text-center tabular-nums"
                                        inputMode="decimal"
                                        aria-label={`${student.name}, ${task.title} score`}
                                        aria-invalid={isEntryInvalid(value, 0, task.maxScore)}
                                        value={value}
                                        onChange={(event) =>
                                            onScoreChange(student.id, task.id, event.target.value)
                                        }
                                    />
                                </TableCell>
                            );
                        })}
                        <TableCell className="border-l border-border text-center font-semibold tabular-nums">
                            {formatGrade(rows[index].grade, { decimals: 1 })}
                        </TableCell>
                        <TableCell
                            className={cn(
                                "text-center font-semibold",
                                STATUS_STYLE[rows[index].status],
                            )}
                        >
                            {STATUS_TEXT[rows[index].status]}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
            <TableFooter aria-live="polite">
                {footerRows.map(([label, value]) => (
                    <TableRow key={label} className={STILL}>
                        <TableHead scope="row" colSpan={LEADING_COLUMNS} className="text-right">
                            {label}
                        </TableHead>
                        <TableCell className="border-l border-border text-center tabular-nums">
                            {value}
                        </TableCell>
                        <TableCell />
                    </TableRow>
                ))}
            </TableFooter>
        </Table>
    );
}
