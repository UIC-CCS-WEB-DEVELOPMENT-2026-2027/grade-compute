// What the sandbox page shows for a term that is released while another is
// still open (F9, F27): the term's official grade, and a way to an open one.
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { formatGrade } from "@/lib/format";
import { FOCUS_HEADING } from "@/hooks/useFocusHeading";
import { calculateOfficialGrade } from "@/lib/grades";
import { getTermLabel } from "@/lib/terms";
import { cn } from "@/lib/utils";

// enrolment: the subject. terms: its class's. termKey: the released term.
// openTermKey: the term to plan instead.
export function ClosedTermSandbox({ enrolment, terms, termKey, openTermKey }) {
    const label = getTermLabel(termKey, terms);
    const grade = calculateOfficialGrade(enrolment, termKey, enrolment.rule);
    return (
        <EmptyState
            title={<h2 className="m-0 type-section-title">The sandbox is closed for {label}</h2>}
            description={
                grade === null
                    ? `${label} has no official grade.`
                    : `Your official ${label} grade is ${formatGrade(grade)}.`
            }
            actions={
                <Link
                    to={`?term=${openTermKey}`}
                    state={FOCUS_HEADING}
                    className={cn(buttonVariants(), "no-underline")}
                >
                    Plan {getTermLabel(openTermKey, terms)}
                </Link>
            }
        />
    );
}
