// "Do you already track this class yourself?" (F4): asked while joining a
// class when the student has subjects of their own this semester and none of
// them has the class's code.
import { useId } from "react";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const describeSubject = (subject) => `${subject.subjectCode} ${subject.subjectName}`;

// suggested: the own subject with the class's title, or null. others: the
// rest of their own subjects. choice: "suggested", "other" or "none".
// otherId: the subject picked for "other", or null. error: shown when "other"
// has no subject yet. onChange({ choice, otherId }).
export function OwnSubjectQuestion({ suggested, others, choice, otherId, error, onChange }) {
    const id = useId();
    const options = [
        suggested && {
            value: "suggested",
            label: `Yes: ${describeSubject(suggested)}`,
            hint: "It has the same title.",
        },
        others.length > 0 && { value: "other", label: "Yes, another one" },
        { value: "none", label: "No, just join" },
    ].filter(Boolean);

    return (
        <FieldSet className="gap-3 border-t border-border pt-3">
            <FieldLegend variant="label" id={`${id}-subject-question`} className="contents">
                Do you already track this class yourself?
            </FieldLegend>
            <RadioGroup
                aria-labelledby={`${id}-subject-question`}
                value={choice}
                onValueChange={(value) => onChange({ choice: value, otherId })}
            >
                {options.map(({ value, label, hint }) => (
                    <Label
                        key={value}
                        className="min-h-11 cursor-pointer gap-3 rounded-md border border-input px-3 py-2 font-normal has-data-checked:border-primary has-data-checked:bg-secondary"
                    >
                        <RadioGroupItem value={value} />
                        <span className="flex min-w-0 flex-col leading-snug wrap-anywhere text-foreground">
                            {label}
                            {hint && <span className="text-muted-foreground">{hint}</span>}
                        </span>
                    </Label>
                ))}
            </RadioGroup>
            {choice === "other" && (
                <Field data-invalid={Boolean(error)} className="gap-1.5">
                    <FieldLabel
                        htmlFor={`${id}-subject`}
                        className="font-normal text-muted-foreground"
                    >
                        Your subject
                    </FieldLabel>
                    <NativeSelect
                        id={`${id}-subject`}
                        value={otherId ?? ""}
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? `${id}-subject-error` : undefined}
                        onChange={(event) =>
                            onChange({ choice, otherId: Number(event.target.value) || null })
                        }
                        className="w-full sm:max-w-sm"
                    >
                        <NativeSelectOption value="">Choose a subject</NativeSelectOption>
                        {others.map((subject) => (
                            <NativeSelectOption
                                key={subject.enrolmentId}
                                value={subject.enrolmentId}
                            >
                                {describeSubject(subject)}
                            </NativeSelectOption>
                        ))}
                    </NativeSelect>
                    {error && <FieldError id={`${id}-subject-error`}>{error}</FieldError>}
                </Field>
            )}
        </FieldSet>
    );
}
