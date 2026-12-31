// One term's card on the Final grades tab of a class with more than one period
// (spec/roles/professor.md §15, T-JM-211): where its grades are, with the dates,
// the one next move and the scores still missing. The move comes first, so a
// long list doesn't push it out of sight.
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ValueList } from "@/features/professor/components/ValueList";
import {
    STATUS_BADGES,
    STATUS_LABELS,
    getStatusDates,
    missingText,
} from "@/features/professor/lib/gradeStatus";

// A term with no official score would list every task, so it says only that.
// Otherwise a plain list, in columns where there's room.
function MissingScores({ name, grade }) {
    if (!grade.hasScores || grade.missingScores.length === 0) {
        return (
            <p className="m-0 type-small text-muted-foreground">
                {grade.hasScores
                    ? "Every student has an official score for every task."
                    : "No official scores yet."}
            </p>
        );
    }
    return (
        <ul
            aria-label={`Missing scores in ${name}`}
            className="m-0 grid w-full list-none gap-x-6 gap-y-1 p-0 sm:grid-cols-2 xl:grid-cols-3"
        >
            {grade.missingScores.map((missing) => (
                <li key={missing.taskId} className="type-small wrap-anywhere text-foreground">
                    {`${missing.title}: ${missingText(missing.count)}`}
                </li>
            ))}
        </ul>
    );
}

// name: the class's name for the term. grade: the term in the API's `terms`.
// hasStudents: whether anyone's scores can be missing. action: the button's
// words. message: what the last press said, or "". onAsk(): the button.
export function TermGradesCard({ name, grade, hasStudents, action, message, onAsk }) {
    const dates = getStatusDates(grade);
    return (
        <Card>
            <CardContent className="flex flex-col items-start gap-4">
                <div className="flex flex-wrap items-center gap-3">
                    <h2 className="m-0 type-section-title text-foreground">{name}</h2>
                    <Badge variant={STATUS_BADGES[grade.status]}>
                        {STATUS_LABELS[grade.status]}
                    </Badge>
                </div>
                {dates.length > 0 && <ValueList items={dates} />}
                <Button
                    type="button"
                    variant={grade.status === "finalized" ? "outline" : "default"}
                    onClick={onAsk}
                >
                    {action}
                </Button>
                <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                    {message}
                </p>
                {hasStudents && <MissingScores name={name} grade={grade} />}
            </CardContent>
        </Card>
    );
}
