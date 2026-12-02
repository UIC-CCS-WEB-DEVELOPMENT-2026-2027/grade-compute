// A class's details on its Class settings tab (spec/roles/professor.md §2,
// T-JM-65): edit them (changing the rule of a class with students asks first),
// and delete the class while no student is enrolled.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
import { Spinner } from "@/components/ui/spinner";
import { ClassForm } from "@/features/professor/components/ClassForm";
import { getChangedClassFields } from "@/features/professor/lib/classes";
import { useApiAction } from "@/hooks/useApiAction";
import { deleteClass, updateClass } from "@/services/classes";

// schoolClass: the class. rules: the professor's own rules. onSaved(class).
export function ClassSettingsCard({ schoolClass, rules, onSaved }) {
    const navigate = useNavigate();
    const save = useApiAction((fields) =>
        updateClass(schoolClass.id, fields, schoolClass.updatedAt),
    );
    const remove = useApiAction(deleteClass);
    const [saved, setSaved] = useState("");
    // A rule change waiting for "Change rule": { fields, resolve }.
    const [ruleChange, setRuleChange] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    // A new form whenever the class changes, so it starts from the saved class.
    const [formKey, setFormKey] = useState(0);

    async function send(fields) {
        const result = await save.run(fields);
        if (result.ok) {
            setSaved("Changes saved.");
            onSaved(result.data);
            setFormKey((key) => key + 1);
        } else if (result.error?.status === 409 && result.error.current) {
            setSaved("This class was changed since you opened it. Here is the newer version.");
            onSaved(result.error.current);
            setFormKey((key) => key + 1);
            return { ok: false, error: null };
        }
        return result;
    }

    async function handleSave(fields) {
        setSaved("");
        const changed = getChangedClassFields(schoolClass, fields);
        if (Object.keys(changed).length === 0) {
            setSaved("Nothing to save.");
            return { ok: true };
        }
        if ("computationRuleId" in changed && schoolClass.studentCount > 0) {
            return new Promise((resolve) => setRuleChange({ fields: changed, resolve }));
        }
        return send(changed);
    }

    const newRule = rules.find((rule) => rule.id === ruleChange?.fields.computationRuleId);

    return (
        <div className="flex flex-col gap-6">
            <Card>
                <CardContent className="flex flex-col gap-5">
                    <h2 className="m-0 type-card-title text-foreground">Class details</h2>
                    <ClassForm
                        key={formKey}
                        initial={schoolClass}
                        rules={rules}
                        pending={save.pending}
                        isSlow={save.isSlow}
                        submitLabel="Save changes"
                        busyLabel="Saving…"
                        onSave={handleSave}
                    />
                    <p role="status" className="m-0 type-small text-muted-foreground empty:hidden">
                        {saved}
                    </p>
                </CardContent>
            </Card>

            <Card>
                <CardContent className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-col gap-1">
                        <h2 className="m-0 type-card-title text-foreground">Delete this class</h2>
                        <p className="m-0 type-small text-muted-foreground">
                            Only a class with no students can be deleted.
                        </p>
                    </div>
                    <Button variant="destructive" onClick={() => setIsDeleting(true)}>
                        Delete class
                    </Button>
                </CardContent>
            </Card>

            <AlertDialog
                open={ruleChange !== null}
                onOpenChange={(open) => {
                    if (open || save.pending) return;
                    ruleChange?.resolve({ ok: false, error: null });
                    setRuleChange(null);
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Change this class's rule?</AlertDialogTitle>
                        <AlertDialogDescription>
                            The grades of its {schoolClass.studentCount}{" "}
                            {schoolClass.studentCount === 1 ? "student" : "students"} will be worked
                            out with {newRule?.ruleName ?? "the new rule"}. Tasks under criteria the
                            new rule doesn't have stay saved but don't count.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={save.pending}>Keep the rule</AlertDialogCancel>
                        <AlertDialogAction
                            disabled={save.pending}
                            onClick={async () => {
                                const result = await send(ruleChange.fields);
                                ruleChange.resolve(result);
                                setRuleChange(null);
                            }}
                        >
                            {save.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            Change rule
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog
                open={isDeleting}
                onOpenChange={(open) => {
                    if (remove.pending) return;
                    setIsDeleting(open);
                    remove.clearError();
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Delete {schoolClass.subjectCode} {schoolClass.programSection}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            The class, its tasks and its join code are deleted. This can't be
                            undone.
                        </AlertDialogDescription>
                        {remove.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {remove.error.message}
                            </p>
                        )}
                        <ServerStartingNotice show={remove.isSlow} className="m-0" />
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={remove.pending}>Keep it</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={remove.pending}
                            onClick={async () => {
                                const result = await remove.run(schoolClass.id);
                                if (result.ok) navigate("/professor/classes", { replace: true });
                            }}
                        >
                            {remove.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {remove.pending ? "Deleting…" : "Delete class"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
