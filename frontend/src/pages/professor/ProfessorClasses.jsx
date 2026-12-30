// The professor's landing page, /professor/classes (spec/roles/professor.md
// §2, §13, T-JM-65): their classes for the chosen semester (?semester=, the
// current one by default), and New class.
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PlusIcon } from "lucide-react";
import { ConfirmEmailFirst } from "@/components/ConfirmEmailFirst";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { ClassForm } from "@/features/professor/components/ClassForm";
import { ClassList } from "@/features/professor/components/ClassList";
import { getSemesterChoices } from "@/features/professor/lib/classes";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { createClass, fetchClasses } from "@/services/classes";
import { fetchRules } from "@/services/rules";
import { fetchCurrentSemester, parseSemesterId, toSemesterId } from "@/services/semesters";

export function ProfessorClasses() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const currentRead = useApiData(["semesters", "current"], (signal) =>
        fetchCurrentSemester({ signal }),
    );
    const current = currentRead.data;
    const chosen = parseSemesterId(searchParams.get("semester")) ?? current ?? null;
    const classesRead = useApiData(chosen ? ["classes", toSemesterId(chosen)] : null, (signal) =>
        fetchClasses(chosen, { signal }),
    );
    const rulesRead = useApiData(["rules"], (signal) => fetchRules({ signal }));
    const ownRules = (rulesRead.data ?? []).filter((rule) => rule.canEdit);
    const [isCreating, setIsCreating] = useState(false);
    const create = useApiAction(createClass);

    const choices = current ? getSemesterChoices(current) : [];
    const chosenChoice = choices.find((choice) => chosen && choice.id === toSemesterId(chosen));

    let body;
    if (currentRead.error || classesRead.error) {
        body = (
            <LoadError
                what="Your classes"
                error={currentRead.error ?? classesRead.error}
                onRetry={() => (currentRead.error ? currentRead.reload() : classesRead.reload())}
            />
        );
    } else if (!classesRead.data) {
        body = (
            <div className="flex flex-col gap-3" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading your classes…
                </span>
                <ServerStartingNotice show={classesRead.isSlow || currentRead.isSlow} />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
            </div>
        );
    } else if (classesRead.data.length === 0) {
        body = (
            <EmptyState
                title={`No classes in ${chosenChoice?.label ?? "this semester"}`}
                description="Create a class to let its students join and to enter their official scores."
                actions={<Button onClick={() => setIsCreating(true)}>New class</Button>}
            />
        );
    } else {
        body = <ClassList classes={classesRead.data} title={chosenChoice?.label} />;
    }

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <PageHeading
                    eyebrow="YOUR TEACHING"
                    title="Classes"
                    description="Your classes, with their students, tasks and official scores."
                    actions={
                        <>
                            {choices.length > 0 && (
                                <Field orientation="horizontal" className="w-auto max-sm:w-full">
                                    <FieldLabel htmlFor="class-semester">Semester</FieldLabel>
                                    <NativeSelect
                                        id="class-semester"
                                        value={chosenChoice?.id ?? ""}
                                        onChange={(event) =>
                                            setSearchParams(
                                                { semester: event.target.value },
                                                { replace: true },
                                            )
                                        }
                                    >
                                        {choices.map((choice) => (
                                            <NativeSelectOption key={choice.id} value={choice.id}>
                                                {choice.label}
                                            </NativeSelectOption>
                                        ))}
                                    </NativeSelect>
                                </Field>
                            )}
                            <Button onClick={() => setIsCreating(true)} disabled={!current}>
                                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                                New class
                            </Button>
                        </>
                    }
                />
                <ConfirmEmailFirst />
                {body}
            </div>

            <Dialog
                open={isCreating}
                onOpenChange={(open) => !create.pending && setIsCreating(open)}
            >
                <DialogContent className="max-h-svh overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>New class</DialogTitle>
                        <DialogDescription>Students join it with its class code.</DialogDescription>
                    </DialogHeader>
                    <ConfirmEmailFirst>
                        {rulesRead.data ? (
                            <ClassForm
                                semester={chosen}
                                rules={ownRules}
                                pending={create.pending}
                                isSlow={create.isSlow}
                                submitLabel="Create class"
                                busyLabel="Creating…"
                                onCancel={() => setIsCreating(false)}
                                onSave={async (fields) => {
                                    const result = await create.run(fields);
                                    if (result.ok) navigate(`/professor/classes/${result.data.id}`);
                                    return result;
                                }}
                            />
                        ) : rulesRead.error ? (
                            <LoadError
                                what="Your rules"
                                error={rulesRead.error}
                                onRetry={rulesRead.reload}
                            />
                        ) : (
                            <Skeleton className="h-64 w-full" />
                        )}
                    </ConfirmEmailFirst>
                </DialogContent>
            </Dialog>
        </PageShell>
    );
}
