// A subject whose grading rule was deleted or can't be read, in Simple view
// (F29): it has no grade or goal until that is put right.
import { Link } from "react-router-dom";
import { BookOpenIcon } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { RuleProblem } from "@/components/RuleProblem";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function NeedsRule({ enrolment }) {
    if (enrolment.ruleProblem) {
        return <RuleProblem reader={enrolment.class.isProfessorsClass ? "member" : "owner"} />;
    }
    return (
        <EmptyState
            title="This subject needs a grading rule"
            description="Its rule was deleted. Choose another one to see your grade."
            actions={
                <Link to="/student/rules" className={cn(buttonVariants(), "no-underline")}>
                    <BookOpenIcon data-icon="inline-start" aria-hidden="true" />
                    Choose a rule
                </Link>
            }
        />
    );
}
