// The questions about consent (F31, T-JM-128): a student's age, then the Privacy
// Notice's box or, under 18, the email of a parent or guardian, who agrees for them.
// Used when registering and for an account made before.
import { Link } from "react-router-dom";
import { RadioChoice } from "@/components/RadioChoice";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSet,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ParentEmailField } from "./ParentEmailField";

const AGES = [
    { value: "adult", label: "18 or older" },
    { value: "minor", label: "Under 18" },
];

const CANNOT_ASK = "This site can't send emails, so it can't ask your parent or guardian.";

// values: lib/consent's NO_CONSENT, changed by onChange({ age }) and so on. errors: by
// the API's field, which is also the id of the control to focus.
export function ConsentFields({ values, onChange, errors, isStudent, canSendEmails = true }) {
    const isMinor = isStudent && values.age === "minor";

    return (
        <FieldGroup className="gap-4">
            {isStudent && (
                <FieldSet className="m-0 min-w-0 gap-2 border-0 p-0">
                    <FieldLegend id="age-question" variant="label" className="text-foreground">
                        How old are you?
                    </FieldLegend>
                    <RadioGroup
                        name="age"
                        aria-labelledby="age-question"
                        aria-describedby={errors.isMinor ? "isMinor-error" : undefined}
                        value={values.age}
                        onValueChange={(age) => onChange({ age })}
                        className="flex flex-wrap gap-2"
                    >
                        {AGES.map(({ value, label }, index) => (
                            <RadioChoice key={value} className="min-w-fit">
                                <RadioGroupItem
                                    id={index === 0 ? "isMinor" : undefined}
                                    value={value}
                                    aria-invalid={Boolean(errors.isMinor)}
                                />
                                {label}
                            </RadioChoice>
                        ))}
                    </RadioGroup>
                    {errors.isMinor && <FieldError id="isMinor-error">{errors.isMinor}</FieldError>}
                </FieldSet>
            )}
            {isMinor ? (
                <ParentEmailField
                    value={values.parentEmail}
                    onChange={(parentEmail) => onChange({ parentEmail })}
                    error={errors.parentEmail ?? (canSendEmails ? undefined : CANNOT_ASK)}
                    hint="We'll ask them to agree before you can use CompUGrade."
                />
            ) : (
                <div className="flex flex-col gap-1.5">
                    <Field
                        orientation="horizontal"
                        data-invalid={Boolean(errors.privacyAccepted)}
                        className="gap-2.5"
                    >
                        <Checkbox
                            id="privacyAccepted"
                            checked={values.accepted}
                            onCheckedChange={(accepted) => onChange({ accepted })}
                            aria-invalid={Boolean(errors.privacyAccepted)}
                            aria-describedby={
                                errors.privacyAccepted ? "privacyAccepted-error" : undefined
                            }
                        />
                        <FieldLabel
                            htmlFor="privacyAccepted"
                            className="block font-normal text-foreground tap:py-2.5"
                        >
                            I have read the{" "}
                            <Link
                                to="/privacy"
                                target="_blank"
                                className="text-primary underline underline-offset-4"
                            >
                                Privacy Notice
                                <span className="sr-only"> (opens in a new tab)</span>
                            </Link>{" "}
                            and agree to it.
                        </FieldLabel>
                    </Field>
                    {errors.privacyAccepted && (
                        <FieldError id="privacyAccepted-error">{errors.privacyAccepted}</FieldError>
                    )}
                </div>
            )}
        </FieldGroup>
    );
}
