// Where the points between a released subject's two final grades come from
// (F27): from the one with the student's own scores to the official one.
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableRow,
} from "@/components/ui/table";
import { formatGrade } from "@/lib/format";
import { cn } from "@/lib/utils";

// The parts of the difference, in the order that leads to the official grade.
const PARTS = ["differences", "missing", "ownTasks"];

const WORDS = {
    own: "With your own scores",
    differences: "Official score differs from yours",
    missing: "No official score",
    ownTasks: "Your own tasks",
    official: "Official final grade",
};

// Points with their sign: "+5", "−3.33".
function formatPoints(points) {
    return `${points > 0 ? "+" : "−"}${Math.abs(points)}`;
}

function GapRow({ label, value, isTotal = false }) {
    return (
        <TableRow className="hover:bg-transparent">
            <TableHead
                scope="row"
                className={cn(
                    "h-auto px-0 py-2.5 whitespace-normal",
                    isTotal ? "text-foreground" : "font-normal text-muted-foreground",
                )}
            >
                {label}
            </TableHead>
            <TableCell
                className={cn(
                    "px-0 py-2.5 text-right text-foreground tabular-nums",
                    isTotal && "font-semibold",
                )}
            >
                {value}
            </TableCell>
        </TableRow>
    );
}

// gap: from getGradeGap. words: the rows' labels, any of them. Nothing shows
// when the two grades are the same.
export function GapTable({ gap, words }) {
    const labels = { ...WORDS, ...words };
    const parts = PARTS.filter((key) => gap[key] !== 0);
    if (parts.length === 0) return null;
    return (
        <Table className="max-w-lg">
            <TableCaption className="sr-only">Where the difference comes from</TableCaption>
            <TableBody>
                <GapRow label={labels.own} value={formatGrade(gap.own)} isTotal />
                {parts.map((key) => (
                    <GapRow key={key} label={labels[key]} value={formatPoints(gap[key])} />
                ))}
                <GapRow label={labels.official} value={formatGrade(gap.official)} isTotal />
            </TableBody>
        </Table>
    );
}
