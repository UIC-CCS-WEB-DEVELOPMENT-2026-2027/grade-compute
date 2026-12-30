// The sign-in page's try-it hero (spec/features.md F1, T-12): a card visitors
// can use without an account, with a Student / Professor switch. Each side
// keeps what was typed while the page is open; nothing is saved or sent to
// the API.
import { useState } from "react";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { ProfessorTryIt } from "@/features/auth/components/ProfessorTryIt";
import { StudentTryIt } from "@/features/auth/components/StudentTryIt";
import { PROFESSOR_EXAMPLE, STUDENT_EXAMPLE } from "@/features/auth/lib/tryIt";
import { cn } from "@/lib/utils";

// className: the page hides the card with it, so what was typed is kept.
export function TryItHero({ className }) {
    const [isProfessor, setIsProfessor] = useState(false);
    const [criteria, setCriteria] = useState(STUDENT_EXAMPLE.criteria);
    const [target, setTarget] = useState(STUDENT_EXAMPLE.target);
    const [students, setStudents] = useState(PROFESSOR_EXAMPLE);

    const changeCriterion = (id, field, value) =>
        setCriteria((rows) =>
            rows.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
        );
    const changeScore = (studentId, taskId, value) =>
        setStudents((rows) =>
            rows.map((row) =>
                row.id === studentId ? { ...row, scores: { ...row.scores, [taskId]: value } } : row,
            ),
        );

    return (
        <Card className={cn("mt-8 w-full max-w-130 shadow-card", className)}>
            <CardHeader>
                <CardTitle>Try it</CardTitle>
                <CardAction>
                    <Field orientation="horizontal" className="gap-2">
                        <span
                            className={cn(
                                "type-small",
                                isProfessor ? "text-muted-foreground" : "font-semibold",
                            )}
                            aria-hidden="true"
                        >
                            Student
                        </span>
                        <Switch
                            id="try-it-mode"
                            checked={isProfessor}
                            onCheckedChange={setIsProfessor}
                            // A 44px touch area, as Settings' switches have.
                            className="tap:after:-inset-y-3.5"
                        />
                        <FieldLabel
                            htmlFor="try-it-mode"
                            className={cn(!isProfessor && "font-normal text-muted-foreground")}
                        >
                            Professor
                        </FieldLabel>
                    </Field>
                </CardAction>
            </CardHeader>
            <CardContent>
                {isProfessor ? (
                    <ProfessorTryIt students={students} onScoreChange={changeScore} />
                ) : (
                    <StudentTryIt
                        criteria={criteria}
                        target={target}
                        onCriterionChange={changeCriterion}
                        onTargetChange={setTarget}
                    />
                )}
            </CardContent>
        </Card>
    );
}
