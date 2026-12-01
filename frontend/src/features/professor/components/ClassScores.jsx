// A class's Scores tab (spec/roles/professor.md §5, §11, T-JM-67): term tabs
// (?term=), and for each leaf criterion of the class's rule its tasks (add,
// edit, delete) and the official-scores grid; under them, who passed the term
// and the final grade.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PlusIcon } from "lucide-react";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { TermNavigation } from "@/components/TermNavigation";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { AttainmentReport } from "@/features/professor/components/AttainmentReport";
import { OfficialScoresGrid } from "@/features/professor/components/OfficialScoresGrid";
import { PassSummary } from "@/features/professor/components/PassSummary";
import { TaskForm } from "@/features/professor/components/TaskForm";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { getRuleLeaves } from "@/lib/rules";
import { getClassTerms, getTermLabel, toTermKey } from "@/lib/terms";
import {
    createTask,
    deleteTask,
    fetchClassScoreChanges,
    fetchRoster,
    updateTask,
} from "@/services/classes";

// How many official scores a task has on the roster.
function scoreCount(roster, task) {
    return roster.filter((entry) =>
        (entry.grades?.[task.term]?.[task.criterionKey] ?? []).some(
            (cell) => cell.id === task.id && cell.officialScore !== null,
        ),
    ).length;
}

// One criterion's tasks and grid.
function CriterionScores({ schoolClass, term, criterion, roster, changes }) {
    const [adding, setAdding] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const create = useApiAction((fields) =>
        createTask(schoolClass.id, { ...fields, term, criterionKey: criterion.id }),
    );
    const update = useApiAction((fields) => updateTask(editing.id, fields, editing.updatedAt));
    const remove = useApiAction((task) => deleteTask(task.id));
    const tasks = schoolClass.tasks.filter(
        (task) => task.term === term && task.criterionKey === criterion.id,
    );

    return (
        <Card>
            <CardContent className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="m-0 type-card-title text-foreground">{criterion.name}</h3>
                    <Button type="button" variant="outline" onClick={() => setAdding(true)}>
                        <PlusIcon data-icon="inline-start" aria-hidden="true" />
                        Add task
                    </Button>
                </div>
                {adding && (
                    <TaskForm
                        pending={create.pending}
                        isSlow={create.isSlow}
                        submitLabel="Add task"
                        busyLabel="Adding…"
                        onCancel={() => setAdding(false)}
                        onSave={async (fields) => {
                            const result = await create.run(fields);
                            if (result.ok) setAdding(false);
                            return result;
                        }}
                    />
                )}
                {tasks.length === 0 ? (
                    <p className="m-0 type-small text-muted-foreground">
                        No {criterion.name} tasks for{" "}
                        {getTermLabel(term, getClassTerms(schoolClass.gradingPeriods))} yet. Add one
                        to enter its scores.
                    </p>
                ) : (
                    <>
                        <ul
                            className="m-0 flex list-none flex-wrap gap-2 p-0"
                            aria-label={`${criterion.name} tasks`}
                        >
                            {tasks.map((task) => (
                                <li
                                    key={task.id}
                                    className="flex flex-wrap items-center gap-1 rounded-lg border border-border px-2 py-1"
                                >
                                    <span className="type-small text-foreground">
                                        {task.title} ({task.maxScore})
                                    </span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        aria-label={`Edit ${task.title}`}
                                        onClick={() => setEditing(task)}
                                    >
                                        Edit
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        aria-label={`Delete ${task.title}`}
                                        onClick={() => setDeleting(task)}
                                    >
                                        Delete
                                    </Button>
                                </li>
                            ))}
                        </ul>
                        {roster.length ? (
                            <OfficialScoresGrid
                                schoolClass={schoolClass}
                                term={term}
                                criterion={criterion}
                                roster={roster}
                                changes={changes}
                            />
                        ) : (
                            <p className="m-0 type-small text-muted-foreground">
                                Students show here once they join the class.
                            </p>
                        )}
                    </>
                )}
            </CardContent>

            <Dialog
                open={editing !== null}
                onOpenChange={(open) => !open && !update.pending && setEditing(null)}
            >
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Edit {editing?.title}</DialogTitle>
                    </DialogHeader>
                    {editing && (
                        <TaskForm
                            key={editing.id}
                            initial={editing}
                            pending={update.pending}
                            isSlow={update.isSlow}
                            submitLabel="Save task"
                            busyLabel="Saving…"
                            onCancel={() => setEditing(null)}
                            onSave={async (fields) => {
                                const result = await update.run(fields);
                                if (result.ok) setEditing(null);
                                return result;
                            }}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <AlertDialog
                open={deleting !== null}
                onOpenChange={(open) => {
                    if (open || remove.pending) return;
                    setDeleting(null);
                    remove.clearError();
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete {deleting?.title}?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Its {deleting ? scoreCount(roster, deleting) : 0} official scores in{" "}
                            {schoolClass.subjectCode} {schoolClass.programSection} will be deleted
                            too.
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
                                const result = await remove.run(deleting);
                                if (result.ok) setDeleting(null);
                            }}
                        >
                            {remove.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            {remove.pending ? "Deleting…" : "Delete task"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Card>
    );
}

// schoolClass: the class, with its rule and tasks.
export function ClassScores({ schoolClass }) {
    const [searchParams, setSearchParams] = useSearchParams();
    const terms = getClassTerms(schoolClass.gradingPeriods);
    const term = toTermKey(searchParams.get("term"), terms);
    const rosterRead = useApiData(["roster", schoolClass.id], (signal) =>
        fetchRoster(schoolClass.id, { signal }),
    );
    const changesRead = useApiData(["score-changes", schoolClass.id], (signal) =>
        fetchClassScoreChanges(schoolClass.id, { signal }),
    );
    const leaves = getRuleLeaves(schoolClass.rule);

    if (rosterRead.error && !rosterRead.data) {
        return <LoadError what="The scores" error={rosterRead.error} onRetry={rosterRead.reload} />;
    }
    if (!rosterRead.data) {
        return (
            <div className="flex flex-col gap-4" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the scores…
                </span>
                <ServerStartingNotice show={rosterRead.isSlow} />
                <Skeleton className="h-48 w-full" />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6">
            <TermNavigation
                termKey={term}
                terms={terms}
                className="mb-0"
                onTermChange={(next) =>
                    setSearchParams({ tab: "scores", term: next }, { replace: true })
                }
            />
            {leaves.map((leaf) => (
                <CriterionScores
                    key={`${term}-${leaf.id}`}
                    schoolClass={schoolClass}
                    term={term}
                    criterion={{ id: leaf.id, name: leaf.name }}
                    roster={rosterRead.data}
                    changes={changesRead.data}
                />
            ))}
            <PassSummary
                roster={rosterRead.data}
                rule={schoolClass.rule}
                term={term}
                termLabel={getTermLabel(term, terms)}
            />
            <AttainmentReport
                roster={rosterRead.data}
                schoolClass={schoolClass}
                term={term}
                termLabel={getTermLabel(term, terms)}
                termKeys={terms.map((item) => item.key)}
            />
        </div>
    );
}
