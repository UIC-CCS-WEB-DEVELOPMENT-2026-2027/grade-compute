// The frame of a released official grade on Subject Detail (F27), of a term or
// of the course: its title, with a lock once final, the grade with its scale
// value and status, and the card's own lines under it.
import { useId } from "react";
import { LockIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GradeStatusBadge } from "@/components/GradeStatusBadge";
import { formatGrade } from "@/lib/format";
import { getGradeScaleValue, getGradeStatus, getRuleSettings } from "@/lib/ruleSettings";

// grade: the official one, or null. rule: the subject's. notes: lines under the
// grade. children: what comes after, across the card. className: the card's.
export function ReleasedGradeCard({ title, isLocked, grade, rule, notes, children, className }) {
    const titleId = useId();
    const settings = getRuleSettings(rule);
    const scaleValue = getGradeScaleValue(settings, grade);

    return (
        <Card role="region" aria-labelledby={titleId} className={className}>
            <CardHeader>
                <CardTitle>
                    <h2
                        id={titleId}
                        className="m-0 flex items-center gap-2 type-section-title text-foreground"
                    >
                        {isLocked && <LockIcon aria-hidden="true" className="size-5 shrink-0" />}
                        {title}
                    </h2>
                </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                    <p className="m-0 flex flex-wrap items-center gap-3">
                        <strong className="type-page-title text-foreground tabular-nums">
                            {formatGrade(grade)}
                        </strong>
                        {scaleValue && (
                            <span className="type-body text-muted-foreground">({scaleValue})</span>
                        )}
                        <GradeStatusBadge status={getGradeStatus(settings, grade)} />
                    </p>
                    {notes}
                </div>
                {children}
            </CardContent>
        </Card>
    );
}
