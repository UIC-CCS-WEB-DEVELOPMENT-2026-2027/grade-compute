// Deletes a class while no student is enrolled, after a confirmation
// (spec/roles/professor.md §2, T-JM-65): the last card of Class settings.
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
import { useFormerStudents } from "@/features/professor/hooks/useFormerStudents";
import { useApiAction } from "@/hooks/useApiAction";
import { deleteClass } from "@/services/classes";

// schoolClass: the class.
export function DeleteClassCard({ schoolClass }) {
    const navigate = useNavigate();
    const remove = useApiAction(deleteClass);
    const [isDeleting, setIsDeleting] = useState(false);
    const left = useFormerStudents(schoolClass.id).data?.students.length ?? 0;

    return (
        <>
            <Card className="border-warning/35">
                <CardContent className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-col gap-1">
                        <h2 className="m-0 type-section-title text-destructive">
                            Delete this class
                        </h2>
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
                            The class, its tasks and its join code are deleted.{" "}
                            {left > 0 &&
                                `So are the records of ${left === 1 ? "1 student" : `${left} students`} who left. `}
                            This can&apos;t be undone.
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
        </>
    );
}
