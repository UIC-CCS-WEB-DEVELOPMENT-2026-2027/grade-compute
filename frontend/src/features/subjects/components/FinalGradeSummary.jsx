// The top of a subject whose professor released its final grades (F27,
// T-JM-121), in place of the target and the two gauges: the official final
// grade, whether it is under review or final, each term's official grade, and
// when and why the professor reopened the grades.
import { LockIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GradeStatusBadge } from "@/components/GradeStatusBadge";
import { formatDay, formatGrade, formatWhen } from "@/lib/format";
import { calculateOfficialFinalGrade, calculateOfficialGrade } from "@/lib/grades";
import { getGradeStage } from "@/lib/gradeStatus";
import { getGradeScaleValue, getGradeStatus, getRuleSettings } from "@/lib/ruleSettings";

// enrolment: the released subject. terms: its class's terms.
export function FinalGradeSummary({ enrolment, terms }) {
    const { class: schoolClass, rule } = enrolment;
    const isFinal = getGradeStage(enrolment) === "final";
    const settings = getRuleSettings(rule);
    const grade = calculateOfficialFinalGrade(enrolment, rule);
    const scaleValue = getGradeScaleValue(settings, grade);
    const { reopened } = schoolClass;

    return (
        <Card role="region" aria-labelledby="final-grade-title">
            <CardHeader>
                <CardTitle>
                    <h2
                        id="final-grade-title"
                        className="m-0 flex items-center gap-2 type-section-title text-foreground"
                    >
                        {isFinal && <LockIcon aria-hidden="true" className="size-5 shrink-0" />}
                        {isFinal ? "Final grade" : "Final grade, under review"}
                    </h2>
                </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
                    <div className="flex flex-col gap-2">
                        <p className="m-0 flex flex-wrap items-center gap-3">
                            <strong className="type-page-title text-foreground tabular-nums">
                                {formatGrade(grade)}
                            </strong>
                            {scaleValue && (
                                <span className="type-body text-muted-foreground">
                                    ({scaleValue})
                                </span>
                            )}
                            <GradeStatusBadge status={getGradeStatus(settings, grade)} />
                        </p>
                        {!isFinal && schoolClass.reviewUntil && (
                            <p className="m-0 type-body font-semibold text-foreground">
                                Check before {formatDay(schoolClass.reviewUntil)}
                            </p>
                        )}
                        <p className="m-0 max-w-prose type-small text-muted-foreground">
                            {isFinal
                                ? "From your professor's official scores."
                                : "From your professor's official scores. They can still change it until it's final."}
                        </p>
                    </div>
                    {terms.length > 1 && (
                        <dl className="m-0 flex flex-wrap gap-2 max-sm:w-full">
                            {terms.map((term) => (
                                <div
                                    key={term.key}
                                    className="flex min-w-20 flex-1 flex-col gap-0.5 rounded-lg border border-border bg-muted px-3 py-2.5 sm:min-w-24"
                                >
                                    <dt className="type-small text-muted-foreground">
                                        {term.label}
                                    </dt>
                                    <dd className="m-0 type-card-title text-foreground tabular-nums">
                                        {formatGrade(
                                            calculateOfficialGrade(enrolment, term.key, rule),
                                        )}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </div>
                {reopened && (
                    <Alert role="note" className="p-4">
                        <AlertTitle>
                            Your professor reopened these grades on {formatWhen(reopened.at)}
                        </AlertTitle>
                        <AlertDescription className="wrap-anywhere">
                            {reopened.reason}
                        </AlertDescription>
                    </Alert>
                )}
            </CardContent>
        </Card>
    );
}
