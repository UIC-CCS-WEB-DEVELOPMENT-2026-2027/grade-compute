// One subject in Simple view (F29): its name, the grade to show and whose it
// is, its status in words, and Open. In My Subjects it also has More, with
// Remove, or Leave for a professor's class, unless the subject is closed.
import { Link } from "react-router-dom";
import { ArrowRightIcon, EllipsisIcon, LogOutIcon, Trash2Icon } from "lucide-react";
import { DotBadge } from "@/components/DotBadge";
import { NotVerifiedBadge } from "@/components/NotVerifiedBadge";
import { RULE_PROBLEM_SHORT } from "@/lib/rules";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getClosedMessage } from "@/lib/gradeStatus";
import { getShownGrade, getShownStatus, showGrade } from "@/lib/simpleView";
import { getSubjectColor } from "@/lib/subjects";
import { cn } from "@/lib/utils";
import { GRADE_WORDS, STATUS_WORDS } from "../lib/simpleText";

// enrolment: the API's. index: its place in the list, for its colour. as: the
// name's heading level. onRemove({ enrolmentId, subjectCode, subjectName,
// isOwnSubject }): asks to remove or leave it; without it there is no More.
export function SimpleSubjectCard({ enrolment, index, as: Heading = "h2", onRemove }) {
    const { subjectCode, subjectName, professorName, isProfessorsClass } = enrolment.class;
    const { grade, source } = getShownGrade(enrolment);
    const { key } = getShownStatus(enrolment);
    const canRemove = onRemove && getClosedMessage(enrolment) === null;

    return (
        <li className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-5 shadow-card">
            <div className="flex min-w-0 flex-1 basis-64 items-stretch gap-4">
                <span
                    aria-hidden="true"
                    className="w-1.5 shrink-0 rounded-full bg-(--subject-color)"
                    style={{ "--subject-color": getSubjectColor(index) }}
                />
                <div className="flex min-w-0 flex-col gap-2">
                    <div className="flex min-w-0 flex-col">
                        <Heading className="m-0 type-section-title wrap-anywhere text-foreground">
                            {subjectName}
                        </Heading>
                        {professorName && (
                            <p className="m-0 type-small wrap-anywhere text-muted-foreground">
                                {professorName}
                            </p>
                        )}
                        {enrolment.class.professorVerified === false && (
                            <span className="mt-1">
                                <NotVerifiedBadge />
                            </span>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        {source && (
                            <p className="m-0 type-body text-muted-foreground">
                                {GRADE_WORDS[source]}:{" "}
                                <strong className="font-semibold tabular-nums text-foreground">
                                    {showGrade(grade)}
                                </strong>
                            </p>
                        )}
                        <DotBadge tone={enrolment.ruleProblem ? "warning" : key}>
                            {enrolment.ruleProblem ? RULE_PROBLEM_SHORT : STATUS_WORDS[key]}
                        </DotBadge>
                    </div>
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
                {canRemove && (
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            render={<Button variant="outline" />}
                            aria-label={`More for ${subjectName}`}
                        >
                            <EllipsisIcon data-icon="inline-start" aria-hidden="true" />
                            More
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-auto min-w-40">
                            <DropdownMenuItem
                                variant="destructive"
                                className="min-h-control gap-2 px-3 type-body"
                                onClick={() =>
                                    onRemove({
                                        enrolmentId: enrolment.id,
                                        subjectCode,
                                        subjectName,
                                        isOwnSubject: !isProfessorsClass,
                                    })
                                }
                            >
                                {isProfessorsClass ? (
                                    <LogOutIcon aria-hidden="true" />
                                ) : (
                                    <Trash2Icon aria-hidden="true" />
                                )}
                                {isProfessorsClass ? "Leave" : "Remove"}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
                <Link
                    to={`/student/subject/${enrolment.id}`}
                    aria-label={`Open ${subjectName}`}
                    className={cn(buttonVariants(), "no-underline")}
                >
                    <ArrowRightIcon data-icon="inline-start" aria-hidden="true" />
                    Open
                </Link>
            </div>
        </li>
    );
}
