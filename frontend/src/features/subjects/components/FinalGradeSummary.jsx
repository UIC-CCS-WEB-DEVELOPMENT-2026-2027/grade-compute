// The top of a term the professor released (F27, T-JM-121, T-JM-210), in place
// of the target and the two gauges: its official grade, whether it is under
// review or final, and when and why the professor reopened it. With one period
// the term is the course, so it is the final grade.
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { formatDay, formatWhen } from "@/lib/format";
import { calculateOfficialGrade } from "@/lib/grades";
import { getGradeStage, getTermGrade } from "@/lib/gradeStatus";
import { ReleasedGradeCard } from "./ReleasedGradeCard";

// enrolment: the subject. termKey: the released term. termLabel: its name, or
// null with one period.
export function FinalGradeSummary({ enrolment, termKey, termLabel }) {
    const isFinal = getGradeStage(enrolment, termKey) === "final";
    const { reviewUntil, reopened } = getTermGrade(enrolment, termKey);
    const name = `${termLabel ?? "Final"} grade`;

    return (
        <ReleasedGradeCard
            title={isFinal ? name : `${name}, under review`}
            isLocked={isFinal}
            grade={calculateOfficialGrade(enrolment, termKey, enrolment.rule)}
            rule={enrolment.rule}
            notes={
                <>
                    {!isFinal && reviewUntil && (
                        <p className="m-0 type-body font-semibold text-foreground">
                            Check before {formatDay(reviewUntil)}
                        </p>
                    )}
                    <p className="m-0 max-w-prose type-small text-muted-foreground">
                        {isFinal
                            ? "From your professor's official scores."
                            : "From your professor's official scores. They can still change it until it's final."}
                    </p>
                </>
            }
        >
            {reopened && (
                <Alert role="note" className="p-4">
                    <AlertTitle>
                        Your professor reopened these grades on {formatWhen(reopened.at)}
                    </AlertTitle>
                    <AlertDescription className="wrap-anywhere">{reopened.reason}</AlertDescription>
                </Alert>
            )}
        </ReleasedGradeCard>
    );
}
