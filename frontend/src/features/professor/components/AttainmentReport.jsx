// The course outcomes' attainment report on the Scores tab
// (spec/roles/professor.md §9, T-JM-68), for the term shown and for the
// course: for each outcome, the students at or above its passing mark, those
// below, the rate, and "Attained" when the rate reaches the target. Students
// don't see it.
import { Card, CardContent } from "@/components/ui/card";
import { getAttainment } from "@/features/professor/lib/outcomes";

function Rows({ title, rows }) {
    return (
        <section className="flex flex-col gap-2" aria-label={title}>
            <h4 className="m-0 type-small font-semibold text-foreground">{title}</h4>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {rows.map((row) => (
                    <li key={row.label} className="flex flex-wrap justify-between gap-2 type-small">
                        <span className="text-foreground">
                            <strong>{row.label}</strong> · {row.criterionName}
                        </span>
                        <span className="text-muted-foreground">
                            {row.passed} at or above, {row.below} below
                            {row.rate === null ? " · no grades yet" : ` · ${row.rate}% · `}
                            {row.rate !== null && (
                                <strong
                                    className={row.attained ? "text-success" : "text-foreground"}
                                >
                                    {row.attained ? "Attained" : "Not attained"}
                                </strong>
                            )}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

// roster: GET /api/classes/{id}/students. schoolClass: the class, with its
// rule and outcomes. term, termLabel. termKeys: the class's terms.
export function AttainmentReport({ roster, schoolClass, term, termLabel, termKeys }) {
    const outcomes = schoolClass.courseOutcomes ?? [];

    return (
        <Card>
            <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                    <h3 className="m-0 type-card-title text-foreground">Course outcomes</h3>
                    <p className="m-0 type-small text-muted-foreground">
                        {outcomes.length
                            ? "Students at or above each outcome's passing mark, from official scores. Only you see this."
                            : "No course outcomes yet. Mark criteria as course outcomes in Class settings."}
                    </p>
                </div>
                {outcomes.length > 0 && (
                    <>
                        <Rows
                            title={termLabel}
                            rows={getAttainment(roster, schoolClass.rule, outcomes, term, termKeys)}
                        />
                        <Rows
                            title="The course"
                            rows={getAttainment(
                                roster,
                                schoolClass.rule,
                                outcomes,
                                "course",
                                termKeys,
                            )}
                        />
                    </>
                )}
            </CardContent>
        </Card>
    );
}
