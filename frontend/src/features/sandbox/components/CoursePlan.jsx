// What the terms left need for a final grade the student chooses (F9,
// T-JM-193). The goal starts on the rule's passing grade, and is saved once the
// student types one or uses it for a target (T-JM-214).
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
} from "@/components/ui/input-group";
import { followsGoal, getCourseGoal, hasSavedGoal, hasTypedTarget } from "@/lib/courseGoal";
import { describeCoursePlan, describeCourseTarget, describeCourseTerm } from "@/lib/coursePlanText";
import { getCoursePlan } from "@/lib/sandbox";
import { parseTargetInput } from "@/lib/targets";

// enrolment: the page's copy, drafts included. terms: the class's own.
// termKey: the term that is open on the page, and target: its sandbox target.
// onGoalChange(goal): the student typed another goal. onUseTarget(grade): makes
// the grade that term needs its sandbox target.
export function CoursePlan({ enrolment, terms, termKey, target, onGoalChange, onUseTarget }) {
    const goal = getCourseGoal(enrolment);
    // The text while the student types, or null.
    const [goalInput, setGoalInput] = useState(null);
    const [error, setError] = useState("");

    const plan = getCoursePlan(enrolment, enrolment.rule, goal, terms);
    const openTerm = plan.terms.find((term) => term.key === termKey && !term.done);
    const canUse = plan.status === "required" && openTerm;

    function commitGoal() {
        if (goalInput === null) return;
        const value = parseTargetInput(goalInput.trim());
        setGoalInput(null);
        if (value === null) {
            setError("Enter a final grade from 0 to 100.");
            return;
        }
        setError("");
        onGoalChange(value);
    }

    return (
        <div className="mt-4 flex flex-col gap-5">
            <Field className="gap-2">
                <FieldLabel htmlFor="sandbox-course-goal" className="font-semibold text-foreground">
                    What final grade do you want?
                </FieldLabel>
                <InputGroup className="max-w-40 has-[[data-slot][aria-invalid=true]]:bg-warning-soft">
                    <InputGroupInput
                        id="sandbox-course-goal"
                        className="font-semibold"
                        type="number"
                        min="0"
                        max="100"
                        step="any"
                        value={goalInput ?? String(goal)}
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? "sandbox-course-goal-error" : undefined}
                        onChange={(event) => {
                            setGoalInput(event.target.value);
                            setError("");
                        }}
                        onBlur={commitGoal}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") event.currentTarget.blur();
                        }}
                    />
                    <InputGroupAddon align="inline-end">
                        <InputGroupText aria-hidden="true">%</InputGroupText>
                    </InputGroupAddon>
                </InputGroup>
                {error && (
                    <small
                        id="sandbox-course-goal-error"
                        className="type-small text-destructive"
                        role="alert"
                    >
                        {error}
                    </small>
                )}
            </Field>

            <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 @xl:grid-cols-3">
                {plan.terms.map((term) => (
                    <li
                        key={term.key}
                        className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-muted px-3.5 py-2.5 type-body"
                    >
                        <span className="font-semibold">{term.label}</span>
                        <span className="text-muted-foreground tabular-nums">
                            {describeCourseTerm(term)}
                        </span>
                    </li>
                ))}
            </ul>

            <p role="status" className="m-0 max-w-prose type-body font-semibold">
                {describeCoursePlan(plan)}
            </p>

            {canUse && (
                <div className="flex flex-col items-start gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onUseTarget(openTerm.required)}
                    >
                        Use as my {openTerm.label} target
                    </Button>
                    <p role="status" className="m-0 max-w-prose type-small text-muted-foreground">
                        {describeCourseTarget({
                            label: openTerm.label,
                            goal,
                            needed: openTerm.required,
                            target,
                            isProfessorsClass: enrolment.class.isProfessorsClass,
                            isFollowing: followsGoal(enrolment, termKey),
                            isTyped: hasSavedGoal(enrolment) && hasTypedTarget(enrolment, termKey),
                        })}
                    </p>
                </div>
            )}
        </div>
    );
}
