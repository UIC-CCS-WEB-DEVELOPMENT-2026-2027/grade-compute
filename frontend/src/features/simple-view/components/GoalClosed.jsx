// What My Goal shows for a term that is released while another is still open
// (F29): the teacher's grade, and a way to an open one.
import { Link } from "react-router-dom";
import { TargetIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { FOCUS_HEADING } from "@/hooks/useFocusHeading";
import { calculateOfficialGrade } from "@/lib/grades";
import { showGrade } from "@/lib/simpleView";
import { getTermLabel } from "@/lib/terms";
import { cn } from "@/lib/utils";

// enrolment: the subject. terms: its class's. termKey: the released term.
// openTermKey: the term to plan instead.
export function GoalClosed({ enrolment, terms, termKey, openTermKey }) {
    const label = getTermLabel(termKey, terms);
    const grade = calculateOfficialGrade(enrolment, termKey, enrolment.rule);
    return (
        <div className="flex flex-col items-start gap-4">
            <p className="m-0 type-body text-foreground">
                {grade === null
                    ? `Your teacher has no ${label} grade.`
                    : `Your teacher's ${label} grade is ${showGrade(grade)}.`}
            </p>
            <Link
                to={`?term=${openTermKey}`}
                state={FOCUS_HEADING}
                className={cn(buttonVariants(), "no-underline")}
            >
                <TargetIcon data-icon="inline-start" aria-hidden="true" />
                Plan {getTermLabel(openTermKey, terms)}
            </Link>
        </div>
    );
}
