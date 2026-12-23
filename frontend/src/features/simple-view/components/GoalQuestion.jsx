// My Goal's second step (F29): "What grade do you want?", with the rule's
// passing grade, 80, 85 and 90 to choose from, or another number.
import { useRef, useState } from "react";
import { ArrowRightIcon, CheckIcon, TargetIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getGoalChoices } from "@/lib/simpleView";
import { parseTargetInput } from "@/lib/targets";
import { cn } from "@/lib/utils";

// passingGrade: the rule's. goal: my goal now. onChoose(goal): a number.
export function GoalQuestion({ passingGrade, goal, onChoose }) {
    const choices = getGoalChoices(passingGrade);
    const [other, setOther] = useState(choices.includes(goal) ? "" : String(goal));
    const [error, setError] = useState("");
    const boxRef = useRef(null);

    function submit(event) {
        event.preventDefault();
        const next = parseTargetInput(other.trim());
        if (next === null) {
            setError("Enter a target grade from 0 to 100.");
            boxRef.current?.focus();
            return;
        }
        onChoose(next);
    }

    return (
        <>
            <div
                role="group"
                aria-label="What grade do you want?"
                className="grid grid-cols-2 gap-4 max-sm:gap-3"
            >
                {choices.map((choice) => {
                    const isGoal = choice === goal;
                    return (
                        <Button
                            key={choice}
                            variant="outline"
                            aria-pressed={isGoal}
                            onClick={() => onChoose(choice)}
                            className={cn(
                                "h-auto min-h-24 flex-wrap gap-x-3 gap-y-1 rounded-xl p-4 whitespace-normal shadow-card hover:border-primary",
                                isGoal && "border-primary bg-secondary",
                            )}
                        >
                            <TargetIcon aria-hidden="true" className="size-6 text-primary" />
                            <span className="type-page-title text-primary">{choice}</span>{" "}
                            {isGoal && (
                                <span className="inline-flex items-center gap-1 type-small font-semibold text-foreground">
                                    <CheckIcon aria-hidden="true" />
                                    My goal now
                                </span>
                            )}
                        </Button>
                    );
                })}
            </div>
            <form
                noValidate
                onSubmit={submit}
                className="rounded-xl border border-border bg-card p-5 shadow-card"
            >
                <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor="other-goal">Another number</FieldLabel>
                    <div className="flex flex-wrap gap-3">
                        <Input
                            ref={boxRef}
                            id="other-goal"
                            inputMode="decimal"
                            autoComplete="off"
                            value={other}
                            onChange={(event) => {
                                setOther(event.target.value);
                                setError("");
                            }}
                            aria-invalid={Boolean(error)}
                            aria-describedby={error ? "other-goal-error" : undefined}
                            className="w-32"
                        />
                        <Button type="submit" variant="outline" className="text-foreground">
                            <ArrowRightIcon data-icon="inline-start" aria-hidden="true" />
                            See my answer
                        </Button>
                    </div>
                    {error && <FieldError id="other-goal-error">{error}</FieldError>}
                </Field>
            </form>
        </>
    );
}
