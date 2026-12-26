// The class's missing tasks, task by task, with the students who have no
// official score for each (spec/roles/professor.md §3, T-JM-66).
import { Card, CardContent } from "@/components/ui/card";
import { getMissingByTask } from "@/features/professor/lib/roster";

// roster: GET /api/classes/{id}/students. schoolClass: the class, with its rule.
export function MissingTasksCard({ roster, schoolClass }) {
    const tasks = getMissingByTask(roster, schoolClass);

    return (
        <Card>
            <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                    <h2 className="m-0 type-section-title text-foreground">Missing tasks</h2>
                    <p className="m-0 type-small text-muted-foreground">
                        {tasks.length
                            ? "Each task with the students who have no official score for it yet."
                            : "Every student has an official score for every task."}
                    </p>
                </div>
                {tasks.length > 0 && (
                    <ul className="m-0 grid list-none gap-3 p-0 xl:grid-cols-2">
                        {tasks.map((task) => (
                            <li
                                key={task.taskId}
                                className="flex flex-col gap-0.5 rounded-lg border border-border bg-muted px-4 py-3"
                            >
                                <span className="type-body font-semibold text-foreground">
                                    {task.termLabel} · {task.criterionName} · {task.title}
                                </span>
                                <span className="type-small wrap-anywhere text-muted-foreground">
                                    {task.students.length}{" "}
                                    {task.students.length === 1 ? "student" : "students"}:{" "}
                                    {task.students.join(", ")}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
}
