// One of a linked student's official subjects, read-only (spec/roles/parent.md
// §4, T-JM-77): the class's terms, the official term and final grades with
// their status, and each criterion's tasks with their official scores, or
// "No score yet". Nothing the student entered themselves is here.
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TermNavigation } from "@/components/TermNavigation";
import { GradeStatusBadge } from "@/components/GradeStatusBadge";
import { GradeStageBadge } from "@/features/parent/components/GradeStageBadge";
import { getSubjectTerm } from "@/features/parent/lib/portal";
import { formatGrade } from "@/lib/format";
import { formatPercent } from "@/lib/rules";

// stage: only for the final grade (GradeStageBadge).
function GradeTile({ label, grade, status, stage = "entering" }) {
    return (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
            <span className="type-small text-muted-foreground">{label}</span>
            <span className="type-section-title tabular-nums text-foreground">
                {formatGrade(grade, { decimals: 2 })}
            </span>
            <span className="flex flex-wrap gap-2">
                <GradeStatusBadge status={status} />
                <GradeStageBadge stage={stage} />
            </span>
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

    return (
        <section aria-labelledby="subject-title" className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <h2 id="subject-title" className="m-0 type-section-title text-foreground">
                    {schoolClass.subjectCode} {schoolClass.subjectName}
                </h2>
                <p className="m-0 type-small text-muted-foreground">
                    {schoolClass.professorName} · {schoolClass.programSection} · {semesterLabel}
                </p>
            </div>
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
                />
                <GradeTile
                    label="Final grade"
                    grade={view.finalGrade}
                    status={view.finalStatus}
                    stage={view.finalStage}
                />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
                {view.criteria.map((criterion) => (
                    <Card key={criterion.id}>
                        <CardHeader>
                            <CardTitle>
                                <h3 className="m-0 type-card-title">
                                    {criterion.name} · {formatPercent(criterion.share)}
                                </h3>
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {criterion.tasks.length === 0 ? (
                                <p className="m-0 type-small text-muted-foreground">
                                    No tasks yet.
                                </p>
                            ) : (
                                <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
                                    {criterion.tasks.map((task) => (
                                        <li
                                            key={task.id}
                                            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 first:pt-0 last:pb-0"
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
                                                    ? "No score yet"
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
