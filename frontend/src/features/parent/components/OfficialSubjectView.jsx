// One of a linked student's official subjects, read-only (spec/roles/parent.md
// §4, T-JM-77): the class's terms, the official term and overall grades with
// their status, and each criterion's tasks with their official scores, or
// "No score yet". The term grade says whether that term is under review or
// finalized (T-JM-210). The overall grade is "Grade so far" until the professor
// has released every term (T-JM-194). Nothing the student entered themselves is
// here.
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ProfessorContact } from "@/components/ProfessorContact";
import { RuleProblem } from "@/components/RuleProblem";
import { TermNavigation } from "@/components/TermNavigation";
import { GradeStatusBadge } from "@/components/GradeStatusBadge";
import { GradeStageBadge } from "@/components/GradeStageBadge";
import { getSubjectTerm } from "@/features/parent/lib/portal";
import { formatGrade } from "@/lib/format";
import { formatPercent } from "@/lib/rules";
import { cn } from "@/lib/utils";

// A grade below passing is on coral; its badge says so in words. note: a line
// under it, or null. stage: the term's or the course's (GradeStageBadge).
// isFinal: the overall grade's own blue.
function GradeTile({ label, grade, status, note = null, stage = "entering", isFinal = false }) {
    const below = status.key === "below";
    return (
        <div
            className={cn(
                "flex flex-col gap-2 rounded-xl border p-5 shadow-card",
                below && "border-warning/35 bg-warning-soft",
                !below && (isFinal ? "border-primary/20 bg-secondary" : "border-border bg-card"),
            )}
        >
            <span
                className={cn(
                    "type-small font-semibold",
                    below ? "text-destructive" : "text-muted-foreground",
                )}
            >
                {label}
            </span>
            <span
                className={cn(
                    "type-page-title tabular-nums",
                    below && "text-destructive",
                    !below && (isFinal ? "text-primary" : "text-foreground"),
                )}
            >
                {formatGrade(grade, { decimals: 2 })}
            </span>
            <span className="flex flex-wrap gap-2">
                <GradeStatusBadge status={status} className="bg-card" />
                <GradeStageBadge stage={stage} />
            </span>
            {note && (
                <span
                    className={cn(
                        "type-small",
                        below ? "text-foreground" : "text-muted-foreground",
                    )}
                >
                    {note}
                </span>
            )}
        </div>
    );
}

// enrolment: one of GET /api/parent/students/{id}/enrolments. term: the
// term in the address. onTermChange(termKey). semesterLabel: "First Semester
// 2026–2027".
export function OfficialSubjectView({ enrolment, term, onTermChange, semesterLabel }) {
    const view = getSubjectTerm(enrolment, term);
    const termLabel = view.terms.find((item) => item.key === view.termKey).label;
    const { class: schoolClass } = enrolment;
    const noScore = view.emptyCountsAsZero
        ? "No score yet. It counts as 0 until there is one."
        : "No score yet";

    return (
        <section aria-labelledby="subject-title" className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h2 id="subject-title" className="m-0 type-section-title text-foreground">
                    {schoolClass.subjectCode} {schoolClass.subjectName}
                </h2>
                <p className="m-0 type-small text-muted-foreground">
                    {schoolClass.professorName} · {schoolClass.programSection} · {semesterLabel}
                </p>
                <ProfessorContact of={schoolClass} />
            </div>
            {enrolment.ruleProblem && <RuleProblem reader="parent" />}
            {view.terms.length > 1 && (
                <TermNavigation
                    termKey={view.termKey}
                    onTermChange={onTermChange}
                    terms={view.terms}
                    className="mb-0"
                />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
                <GradeTile
                    label={`${termLabel} grade`}
                    grade={view.termGrade}
                    status={view.termStatus}
                    stage={view.termStage}
                />
                <GradeTile
                    label={view.finalLabel}
                    grade={view.finalGrade}
                    status={view.finalStatus}
                    note={
                        view.finalStage === "entering"
                            ? "From the scores posted so far. It can still change."
                            : null
                    }
                    stage={view.finalStage}
                    isFinal
                />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
                {view.criteria.map((criterion) => (
                    <Card key={criterion.id}>
                        <CardHeader>
                            <h3 className="m-0 type-card-title wrap-anywhere text-foreground">
                                {criterion.name} · {formatPercent(criterion.share)}
                            </h3>
                        </CardHeader>
                        <CardContent>
                            {criterion.tasks.length === 0 ? (
                                <p className="m-0 type-small text-muted-foreground">
                                    No tasks yet.
                                </p>
                            ) : (
                                <ul className="m-0 flex list-none flex-col divide-y divide-border border-0 border-t border-solid border-border p-0">
                                    {criterion.tasks.map((task) => (
                                        <li
                                            key={task.id}
                                            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 last:pb-0"
                                        >
                                            <span className="type-body wrap-anywhere text-foreground">
                                                {task.title}
                                            </span>
                                            <span
                                                className={
                                                    task.score === null
                                                        ? "type-small text-muted-foreground"
                                                        : "type-body font-semibold tabular-nums text-foreground"
                                                }
                                            >
                                                {task.score === null
                                                    ? noScore
                                                    : `${task.score} / ${task.maxScore}`}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                ))}
            </div>
        </section>
    );
}
