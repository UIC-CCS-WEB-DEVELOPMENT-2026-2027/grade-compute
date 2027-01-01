// A class's attendance setting on Class settings (spec/roles/professor.md §10,
// T-JM-69): on or off, how much an absence and a late count, and the absences
// after which a student is asked to consult or dropped. None of it can change
// while a finalized term has a session (T-JM-211).
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import { ATTENDANCE_LABELS } from "@/features/professor/lib/classes";
import { getFinalizedTerms, sayCantChange } from "@/features/professor/lib/gradeStatus";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { DEFAULT_ATTENDANCE } from "@/lib/attendance";
import { fetchAttendance, updateClass } from "@/services/classes";

// Each setting: the message for a value out of range (the API's), and its highest value.
const FIELDS = [
    ["absentWeight", "Enter how much an absence counts, from 0 to 10.", 10],
    ["lateWeight", "Enter how much a late counts, from 0 to 10.", 10],
    [
        "consultAfter",
        "Enter the absences after which a student is asked to consult, from 0 to 100.",
        100,
    ],
    ["dropAfter", "Enter the absences after which a student is dropped, from 0 to 100.", 100],
];

function check(values) {
    const errors = {};
    for (const [name, message, high] of FIELDS) {
        const text = String(values[name]).trim();
        if (!/^\d+(\.\d+)?$/.test(text) || Number(text) > high) errors[name] = message;
    }
    if (
        !errors.dropAfter &&
        !errors.consultAfter &&
        Number(values.dropAfter) <= Number(values.consultAfter)
    ) {
        errors.dropAfter = "Drop must come after Consult.";
    }
    return errors;
}

// The fields' text, from a class's settings (the usual counts while it's off).
function fieldValues(schoolClass) {
    return Object.fromEntries(
        Object.entries(schoolClass.attendance ?? DEFAULT_ATTENDANCE).map(([key, value]) => [
            key,
            String(value),
        ]),
    );
}

// schoolClass: the class. onSaved(class). After a save, or a 409's newer
// class, the fields show the class the API answered with, and the card keeps
// its message (it isn't remounted).
export function AttendanceSettingsCard({ schoolClass, onSaved }) {
    const id = useId();
    const [on, setOn] = useState(schoolClass.attendance !== null);
    const [values, setValues] = useState(() => fieldValues(schoolClass));
    const [errors, setErrors] = useState({});
    const [status, setStatus] = useState("");
    const save = useApiAction((attendance) =>
        updateClass(schoolClass.id, { attendance }, schoolClass.updatedAt),
    );
    // Only a finalized term's sessions close the card, so they are read once a
    // term is finalized. If that fails the card stays open: the API refuses the
    // change anyway.
    const finalized = getFinalizedTerms(schoolClass);
    const sessionsRead = useApiData(
        finalized.length ? ["attendance", schoolClass.id] : null,
        (signal) => fetchAttendance(schoolClass.id, { signal }),
    );
    const lock = sayCantChange(
        finalized.filter(({ key }) => sessionsRead.data?.some((session) => session.term === key)),
        "the attendance settings can't be changed",
    );
    const isChecking = finalized.length > 0 && !sessionsRead.data && !sessionsRead.error;
    const isClosed = Boolean(lock) || isChecking;
    // A change typed before the lock arrived isn't shown as the class's.
    const shownOn = lock ? schoolClass.attendance !== null : on;
    const shownValues = lock ? fieldValues(schoolClass) : values;

    function showClass(saved) {
        setOn(saved.attendance !== null);
        setValues(fieldValues(saved));
        onSaved(saved);
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setStatus("");
        const found = on ? check(values) : {};
        setErrors(found);
        if (Object.keys(found).length) return;
        const result = await save.run(
            on
                ? Object.fromEntries(
                      Object.entries(values).map(([key, value]) => [key, Number(value)]),
                  )
                : null,
        );
        if (result.ok) {
            setStatus("Changes saved.");
            showClass(result.data);
        } else if (result.error?.status === 409 && result.error.current) {
            setStatus("This class was changed since you opened it. Here is the newer version.");
            showClass(result.error.current);
        } else if (result.error) {
            // "attendance" alone is about the whole setting, not one of its fields.
            const { attendance: refusal, ...byPath } = result.error.fieldErrors ?? {};
            const fieldErrors = Object.fromEntries(
                Object.entries(byPath).map(([key, message]) => [
                    key.replace("attendance.", ""),
                    message,
                ]),
            );
            setErrors(fieldErrors);
            if (!Object.keys(fieldErrors).length) setStatus(refusal ?? result.error.message);
        }
    }

    return (
        <Card>
            <CardContent>
                <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
                    <h2 className="m-0 type-section-title text-foreground">Attendance</h2>
                    <Field orientation="horizontal">
                        <Switch
                            id={`${id}-on`}
                            checked={shownOn}
                            onCheckedChange={setOn}
                            disabled={isClosed}
                            aria-describedby={lock ? `${id}-lock` : undefined}
                            className="tap:after:-inset-y-3.5"
                        />
                        <FieldContent>
                            <FieldLabel htmlFor={`${id}-on`}>Take attendance</FieldLabel>
                            <FieldDescription>
                                Sessions and each student's present, late or absent, on each term's
                                sheet of the class record. It never changes a grade.
                            </FieldDescription>
                        </FieldContent>
                    </Field>
                    {shownOn && (
                        <div className="grid gap-5 sm:grid-cols-2">
                            {FIELDS.map(([name]) => (
                                <Field key={name} data-invalid={Boolean(errors[name])}>
                                    <FieldLabel htmlFor={`${id}-${name}`}>
                                        {ATTENDANCE_LABELS[name]}
                                    </FieldLabel>
                                    <Input
                                        id={`${id}-${name}`}
                                        inputMode="decimal"
                                        value={shownValues[name]}
                                        disabled={isClosed}
                                        aria-describedby={lock ? `${id}-lock` : undefined}
                                        aria-invalid={Boolean(errors[name])}
                                        onChange={(event) => {
                                            const { value } = event.target;
                                            setValues((current) => ({ ...current, [name]: value }));
                                            setErrors((current) => ({
                                                ...current,
                                                [name]: undefined,
                                            }));
                                        }}
                                    />
                                    {errors[name] && <FieldError>{errors[name]}</FieldError>}
                                </Field>
                            ))}
                        </div>
                    )}
                    <div className="flex flex-wrap items-center gap-3">
                        {lock ? (
                            <p id={`${id}-lock`} className="m-0 type-small text-muted-foreground">
                                {lock}
                            </p>
                        ) : (
                            <Button type="submit" disabled={save.pending || isChecking}>
                                {save.pending && (
                                    <Spinner data-icon="inline-start" aria-hidden="true" />
                                )}
                                Save attendance
                            </Button>
                        )}
                        <p
                            role="status"
                            className="m-0 type-small text-muted-foreground empty:hidden"
                        >
                            {status}
                        </p>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}
