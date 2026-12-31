// "What can this parent get?" (spec/roles/parent.md §8): grades with the weekly email,
// or grades only. Nothing is chosen in advance.
import { useId } from "react";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const ANSWERS = [
    { value: "email", label: "Grades, and a weekly email when there are new scores" },
    { value: "grades", label: "Grades only" },
];

// value, onChange(value), error, firstRef: useWeeklyEmailChoice's choice.
export function WeeklyEmailChoice({ value, onChange, error, firstRef, disabled }) {
    const id = useId();

    return (
        <FieldSet className="m-0 min-w-0 gap-2 border-0 p-0">
            <FieldLegend id={`${id}-question`} variant="label" className="text-foreground">
                What can this parent get?
            </FieldLegend>
            <RadioGroup
                aria-labelledby={`${id}-question`}
                aria-describedby={error ? `${id}-error` : undefined}
                value={value}
                onValueChange={onChange}
                disabled={disabled}
            >
                {ANSWERS.map((answer, index) => (
                    <Label
                        key={answer.value}
                        className="min-h-11 cursor-pointer gap-3 rounded-md border border-input bg-card px-3 py-2 font-normal has-data-checked:border-primary has-data-checked:bg-secondary"
                    >
                        <RadioGroupItem
                            ref={index === 0 ? firstRef : undefined}
                            value={answer.value}
                            aria-invalid={Boolean(error)}
                        />
                        <span className="leading-snug text-foreground">{answer.label}</span>
                    </Label>
                ))}
            </RadioGroup>
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
        </FieldSet>
    );
}
