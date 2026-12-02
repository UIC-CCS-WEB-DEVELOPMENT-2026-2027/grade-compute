// Under the grids, who passed the term and the final grade, at the class
// rule's passing grade (spec/roles/professor.md §11, T-JM-67).
import { Card, CardContent } from "@/components/ui/card";
import { getPassSummary } from "@/features/professor/lib/grid";
import { getRuleSettings } from "@/lib/ruleSettings";

// roster: GET /api/classes/{id}/students. rule: the class's rule. term, and
// its name in the class's grading periods.
export function PassSummary({ roster, rule, term, termLabel }) {
    const rows = [
        [`${termLabel} grade`, getPassSummary(roster, rule, term)],
        ["Final grade so far", getPassSummary(roster, rule, "final")],
    ];

    return (
        <Card>
            <CardContent className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                    <h3 className="m-0 type-card-title text-foreground">Class summary</h3>
                    <p className="m-0 type-small text-muted-foreground">
                        Official grades only. Passing is {getRuleSettings(rule).passingGrade} or
                        more.
                    </p>
                </div>
                <dl className="m-0 grid gap-3 sm:grid-cols-2">
                    {rows.map(([label, summary]) => (
                        <div key={label} className="flex flex-col gap-0.5">
                            <dt className="type-small font-semibold text-foreground">{label}</dt>
                            <dd className="m-0 type-body text-muted-foreground">
                                {summary.passed} passed, {summary.failed} failed
                                {summary.rate === null ? "" : `, pass rate ${summary.rate}%`}
                            </dd>
                        </div>
                    ))}
                </dl>
            </CardContent>
        </Card>
    );
}
