// Add a registered student to a class by email (spec/roles/professor.md §3,
// T-JM-66). The API's messages show under the field: "No student account uses
// this email.", "This student is already in this class." or "This student
// added this subject themselves. Ask them to join with the class code, so they
// can link it."
import { useId, useState } from "react";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { addStudent } from "@/services/classes";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// classId: the class. onAdded(entry): the new roster entry.
export function AddStudentForm({ classId, onAdded }) {
    const id = useId();
    const [email, setEmail] = useState("");
    const [error, setError] = useState("");
    const [added, setAdded] = useState("");
    const add = useApiAction((value) => addStudent(classId, value));

    async function handleSubmit(event) {
        event.preventDefault();
        if (add.pending) return;
        setAdded("");
        const value = email.trim();
        if (!value) return setError("Enter the student's email.");
        if (!EMAIL.test(value)) return setError("Enter a valid email address.");
        const result = await add.run(value);
        if (result.ok) {
            setEmail("");
            setAdded(`${result.data.name} was added to the class.`);
            onAdded(result.data);
        } else if (result.error) {
            const { status, apiMessage, fieldErrors, message } = result.error;
            setError(
                Object.values(fieldErrors ?? {})[0] ??
                    ((status === 404 || status === 409) && apiMessage ? apiMessage : message),
            );
        }
    }

    return (
        <Card>
            <CardContent>
                <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
                    <Field data-invalid={Boolean(error)}>
                        <FieldLabel
                            htmlFor={`${id}-email`}
                            className="font-heading type-section-title"
                        >
                            Add a student by email
                        </FieldLabel>
                        <div className="flex flex-wrap gap-3">
                            <Input
                                id={`${id}-email`}
                                type="email"
                                autoComplete="off"
                                className="min-w-0 flex-1 basis-60"
                                value={email}
                                aria-invalid={Boolean(error)}
                                aria-describedby={error ? `${id}-error` : undefined}
                                onChange={(event) => {
                                    setEmail(event.target.value);
                                    setError("");
                                }}
                            />
                            <Button type="submit" disabled={add.pending}>
                                {add.pending && (
                                    <Spinner data-icon="inline-start" aria-hidden="true" />
                                )}
                                {add.pending ? "Adding…" : "Add student"}
                            </Button>
                        </div>
                        <FieldDescription>
                            The email of a student who already has a CompUGrade account.
                        </FieldDescription>
                        {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
                    </Field>
                    <ServerStartingNotice show={add.isSlow} className="m-0 empty:-mt-3" />
                    <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                        {added}
                    </p>
                </form>
            </CardContent>
        </Card>
    );
}
