// A class's grading settings and course outcomes on its Class settings tab
// (spec/roles/professor.md §8, §9, T-JM-68). Grading periods: Prelim,
// Midterm and Finals; one period; or Term 1 to Term 3. The school level only
// suggests templates. Any criterion of the class's rule can be a course
// outcome, with a passing mark and a target. Once the class has official
// scores, a change asks first, and says what it hides (T-JM-164). The periods
// can't change while a term is finalized (T-JM-211).
import { useId, useState } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { GRADING_PERIOD_LABELS, SCHOOL_LEVEL_LABELS } from "@/features/professor/lib/classes";
import { getFinalizedTerms, sayCantChange } from "@/features/professor/lib/gradeStatus";
import { getHiddenNote, getHidingWarning } from "@/features/professor/lib/hiddenTerms";
import { getCriterionChoices } from "@/features/professor/lib/outcomes";
import { useApiAction } from "@/hooks/useApiAction";
import { updateClass } from "@/services/classes";

function suggestion(level) {
    if (!level) return "Choose a level to see which template rules suit it.";
    return level === "college"
        ? "Suggested: the College template rules on Grade Rules."
        : "Suggested: the DepEd template rules on Grade Rules.";
}

const isNumberIn = (text, low, high) =>
    /^\d+(\.\d+)?$/.test(String(text).trim()) && Number(text) >= low && Number(text) <= high;

// The browser's checks for the outcomes, with the API's words, keyed
// "<index>.<field>".
function checkOutcomes(rows) {
    const errors = {};
    const seenKeys = new Set();
    const seenLabels = new Set();
    rows.forEach((row, index) => {
        const label = row.label.trim();
        if (!label) errors[`${index}.label`] = "Give each outcome a short name, such as CO1.";
        else if (label.length > 10) errors[`${index}.label`] = "Use 10 characters or fewer.";
        else if (seenLabels.has(label.toLowerCase())) {
            errors[`${index}.label`] = "Give each outcome its own name.";
        }
        if (seenKeys.has(row.criterionKey)) {
            errors[`${index}.criterionKey`] = "Choose one of the rule's criteria, each once.";
        }
        if (!isNumberIn(row.passingMark, 0, 100)) {
            errors[`${index}.passingMark`] = "Enter a passing mark from 0 to 100.";
        }
        if (!isNumberIn(row.target, 0, 100))
            errors[`${index}.target`] = "Enter a target from 0 to 100%.";
        seenKeys.add(row.criterionKey);
        seenLabels.add(label.toLowerCase());
    });
    return errors;
}

// The outcome rows the form edits, from a class.
function outcomeRows(schoolClass) {
    return (schoolClass.courseOutcomes ?? []).map((outcome) => ({
        ...outcome,
        passingMark: String(outcome.passingMark),
        target: String(outcome.target),
    }));
}

// schoolClass: the class, with its rule. onSaved(class). After a save, or a
// 409's newer class, the fields show the class the API answered with, and the
// card keeps its message (it isn't remounted).
export function ClassGradingSettings({ schoolClass, onSaved }) {
    const id = useId();
    const choices = getCriterionChoices(schoolClass.rule);
    const [periods, setPeriods] = useState(schoolClass.gradingPeriods);
    const [level, setLevel] = useState(schoolClass.schoolLevel ?? "");
    const [rows, setRows] = useState(() => outcomeRows(schoolClass));
    const [errors, setErrors] = useState({});
    const [status, setStatus] = useState({ grading: "", outcomes: "" });
    const [pending, setPending] = useState(null);
    const save = useApiAction((fields) =>
        updateClass(schoolClass.id, fields, schoolClass.updatedAt),
    );

    function showClass(saved) {
        setPeriods(saved.gradingPeriods);
        setLevel(saved.schoolLevel ?? "");
        setRows(outcomeRows(saved));
        onSaved(saved);
    }

    async function send(part, fields) {
        const result = await save.run(fields);
        if (result.ok) {
            setStatus((current) => ({ ...current, [part]: "Changes saved." }));
            showClass(result.data);
        } else if (result.error?.status === 409 && result.error.current) {
            setStatus((current) => ({
                ...current,
                [part]: "This class was changed since you opened it. Here is the newer version.",
            }));
            showClass(result.error.current);
        } else if (result.error) {
            const first = Object.values(result.error.fieldErrors ?? {})[0];
            setStatus((current) => ({ ...current, [part]: first ?? result.error.message }));
        }
    }

    function submit(part, fields) {
        setStatus({ grading: "", outcomes: "" });
        const hiding = fields.gradingPeriods
            ? getHidingWarning(schoolClass, fields.gradingPeriods)
            : "";
        if (schoolClass.officialScoreCount > 0 || hiding) setPending({ part, fields, hiding });
        else send(part, fields);
    }

    function saveOutcomes(event) {
        event.preventDefault();
        const found = checkOutcomes(rows);
        setErrors(found);
        if (Object.keys(found).length) return;
        submit("outcomes", {
            courseOutcomes: rows.map((row) => ({
                criterionKey: row.criterionKey,
                label: row.label.trim(),
                passingMark: Number(row.passingMark),
                target: Number(row.target),
            })),
        });
    }

    const setRow = (index, name, value) => {
        setRows((current) =>
            current.map((row, at) => (at === index ? { ...row, [name]: value } : row)),
        );
        setErrors((current) => ({ ...current, [`${index}.${name}`]: undefined }));
    };

    const hiddenNote = getHiddenNote(schoolClass);
    const periodsLock = sayCantChange(
        getFinalizedTerms(schoolClass),
        "the grading periods can't be changed",
    );
    // A choice made before the lock arrived isn't sent or shown.
    const shownPeriods = periodsLock ? schoolClass.gradingPeriods : periods;

    return (
        <div className="flex flex-col gap-6">
            <Card>
                <CardContent>
                    <form
                        className="flex flex-col gap-5"
                        noValidate
                        onSubmit={(event) => {
                            event.preventDefault();
                            submit("grading", {
                                gradingPeriods: shownPeriods,
                                schoolLevel: level || null,
                            });
                        }}
                    >
                        <h2 className="m-0 type-section-title text-foreground">Grading</h2>
                        <div className="grid gap-5 sm:grid-cols-2">
                            <Field>
                                <FieldLabel htmlFor={`${id}-periods`}>Grading periods</FieldLabel>
                                <NativeSelect
                                    id={`${id}-periods`}
                                    value={shownPeriods}
                                    disabled={Boolean(periodsLock)}
                                    aria-describedby={
                                        periodsLock ? `${id}-periods-lock` : undefined
                                    }
                                    onChange={(event) => setPeriods(event.target.value)}
                                >
                                    {Object.entries(GRADING_PERIOD_LABELS).map(([value, label]) => (
                                        <NativeSelectOption key={value} value={value}>
                                            {label}
                                        </NativeSelectOption>
                                    ))}
                                </NativeSelect>
                                <FieldDescription
                                    id={periodsLock ? `${id}-periods-lock` : undefined}
                                >
                                    {periodsLock ??
                                        "The terms your students see on their subject and plan."}
                                </FieldDescription>
                            </Field>
                            <Field>
                                <FieldLabel htmlFor={`${id}-level`}>School level</FieldLabel>
                                <NativeSelect
                                    id={`${id}-level`}
                                    value={level}
                                    onChange={(event) => setLevel(event.target.value)}
                                >
                                    {Object.entries(SCHOOL_LEVEL_LABELS).map(([value, label]) => (
                                        <NativeSelectOption key={value} value={value}>
                                            {label}
                                        </NativeSelectOption>
                                    ))}
                                </NativeSelect>
                                <FieldDescription>{suggestion(level)}</FieldDescription>
                            </Field>
                        </div>
                        {hiddenNote && (
                            <p className="m-0 rounded-lg bg-warning-soft p-3 type-small text-foreground">
                                {hiddenNote}
                            </p>
                        )}
                        <div className="flex flex-wrap items-center gap-3">
                            <Button type="submit" disabled={save.pending}>
                                Save grading
                            </Button>
                            <p
                                role="status"
                                className="m-0 type-small text-muted-foreground empty:hidden"
                            >
                                {status.grading}
                            </p>
                        </div>
                    </form>
                </CardContent>
            </Card>

            <Card>
                <CardContent>
                    <form className="flex flex-col gap-5" noValidate onSubmit={saveOutcomes}>
                        <div className="flex flex-col gap-1">
                            <h2 className="m-0 type-section-title text-foreground">
                                Course outcomes
                            </h2>
                            <p className="m-0 type-small text-muted-foreground">
                                Mark criteria of the class's rule as course outcomes. Their
                                attainment shows on the Class record tab; students don't see it.
                            </p>
                        </div>
                        {rows.length === 0 && (
                            <p className="m-0 type-small text-muted-foreground">
                                No course outcomes yet.
                            </p>
                        )}
                        <ul className="m-0 flex list-none flex-col gap-4 p-0">
                            {rows.map((row, index) => (
                                <li
                                    key={index}
                                    className="grid items-start gap-3 rounded-lg border border-border bg-muted p-4 sm:grid-cols-2 xl:grid-cols-4"
                                >
                                    <Field data-invalid={Boolean(errors[`${index}.label`])}>
                                        <FieldLabel htmlFor={`${id}-label-${index}`}>
                                            Name
                                        </FieldLabel>
                                        <Input
                                            id={`${id}-label-${index}`}
                                            value={row.label}
                                            aria-invalid={Boolean(errors[`${index}.label`])}
                                            onChange={(event) =>
                                                setRow(index, "label", event.target.value)
                                            }
                                        />
                                        {errors[`${index}.label`] && (
                                            <FieldError>{errors[`${index}.label`]}</FieldError>
                                        )}
                                    </Field>
                                    <Field data-invalid={Boolean(errors[`${index}.criterionKey`])}>
                                        <FieldLabel htmlFor={`${id}-criterion-${index}`}>
                                            Criterion
                                        </FieldLabel>
                                        <NativeSelect
                                            id={`${id}-criterion-${index}`}
                                            value={row.criterionKey}
                                            onChange={(event) =>
                                                setRow(index, "criterionKey", event.target.value)
                                            }
                                        >
                                            {choices.map((choice) => (
                                                <NativeSelectOption
                                                    key={choice.id}
                                                    value={choice.id}
                                                >
                                                    {choice.name}
                                                </NativeSelectOption>
                                            ))}
                                        </NativeSelect>
                                        {errors[`${index}.criterionKey`] && (
                                            <FieldError>
                                                {errors[`${index}.criterionKey`]}
                                            </FieldError>
                                        )}
                                    </Field>
                                    <Field data-invalid={Boolean(errors[`${index}.passingMark`])}>
                                        <FieldLabel htmlFor={`${id}-mark-${index}`}>
                                            Passing mark
                                        </FieldLabel>
                                        <Input
                                            id={`${id}-mark-${index}`}
                                            inputMode="decimal"
                                            value={row.passingMark}
                                            aria-invalid={Boolean(errors[`${index}.passingMark`])}
                                            onChange={(event) =>
                                                setRow(index, "passingMark", event.target.value)
                                            }
                                        />
                                        {errors[`${index}.passingMark`] && (
                                            <FieldError>
                                                {errors[`${index}.passingMark`]}
                                            </FieldError>
                                        )}
                                    </Field>
                                    <Field data-invalid={Boolean(errors[`${index}.target`])}>
                                        <FieldLabel htmlFor={`${id}-target-${index}`}>
                                            Target (% of students)
                                        </FieldLabel>
                                        <div className="flex gap-2">
                                            <Input
                                                id={`${id}-target-${index}`}
                                                inputMode="decimal"
                                                value={row.target}
                                                aria-invalid={Boolean(errors[`${index}.target`])}
                                                onChange={(event) =>
                                                    setRow(index, "target", event.target.value)
                                                }
                                            />
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                aria-label={`Remove ${row.label || `outcome ${index + 1}`}`}
                                                onClick={() =>
                                                    setRows((current) =>
                                                        current.filter((_, at) => at !== index),
                                                    )
                                                }
                                            >
                                                <XIcon aria-hidden="true" />
                                            </Button>
                                        </div>
                                        {errors[`${index}.target`] && (
                                            <FieldError>{errors[`${index}.target`]}</FieldError>
                                        )}
                                    </Field>
                                </li>
                            ))}
                        </ul>
                        <div className="flex flex-wrap items-center gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={choices.length === 0}
                                onClick={() =>
                                    setRows((current) => [
                                        ...current,
                                        {
                                            criterionKey:
                                                choices.find(
                                                    (choice) =>
                                                        !current.some(
                                                            (row) => row.criterionKey === choice.id,
                                                        ),
                                                )?.id ?? choices[0].id,
                                            label: `CO${current.length + 1}`,
                                            passingMark: "75",
                                            target: "70",
                                        },
                                    ])
                                }
                            >
                                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                                Add an outcome
                            </Button>
                            <Button type="submit" disabled={save.pending}>
                                Save outcomes
                            </Button>
                            <p
                                role="status"
                                className="m-0 type-small text-muted-foreground empty:hidden"
                            >
                                {status.outcomes}
                            </p>
                        </div>
                    </form>
                </CardContent>
            </Card>
            <ServerStartingNotice show={save.isSlow} className="m-0 empty:-mt-6" />

            <AlertDialog
                open={pending !== null}
                onOpenChange={(open) => !open && !save.pending && setPending(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Change how this class is graded?</AlertDialogTitle>
                        <AlertDialogDescription>
                            It already has {schoolClass.officialScoreCount} official{" "}
                            {schoolClass.officialScoreCount === 1 ? "score" : "scores"}. Your
                            students see the change at once; their scores stay saved under the same
                            terms and criteria.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    {pending?.hiding && (
                        <p className="m-0 rounded-lg bg-warning-soft p-3 type-small text-foreground">
                            {pending.hiding}
                        </p>
                    )}
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={save.pending}>
                            Keep it as it is
                        </AlertDialogCancel>
                        <AlertDialogAction
                            disabled={save.pending}
                            onClick={async () => {
                                await send(pending.part, pending.fields);
                                setPending(null);
                            }}
                        >
                            {save.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            Change it
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
