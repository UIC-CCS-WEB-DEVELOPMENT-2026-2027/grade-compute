// What a class keeps of a student who left it or was removed (spec/roles/
// professor.md §3, T-JM-161): their official scores, every change to one, and
// their attendance. It can only be read.
import { ScoreChangeItem } from "@/components/ScoreChangeItem";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { MARK_LABELS } from "@/features/professor/lib/recordAttendance";
import { getOfficialScores } from "@/features/professor/lib/roster";
import { formatDay } from "@/lib/format";

function Section({ title, none, children }) {
    return (
        <section className="flex flex-col gap-2">
            <h3 className="m-0 type-card-title text-foreground">{title}</h3>
            {none ? <p className="m-0 type-small text-muted-foreground">{none}</p> : children}
        </section>
    );
}

// A name and a value on each line.
function Rows({ label, rows }) {
    return (
        <ul aria-label={label} className="m-0 flex list-none flex-col divide-y divide-border p-0">
            {rows.map(({ key, name, value }) => (
                <li key={key} className="flex items-baseline justify-between gap-4 py-2 type-body">
                    <span className="min-w-0 wrap-anywhere text-foreground">{name}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">{value}</span>
                </li>
            ))}
        </ul>
    );
}

// student: one of GET /api/classes/{id}/former-students; it stays set while the
// dialog closes. schoolClass: the class, with its rule. onClose().
export function FormerStudentRecords({ student, open, schoolClass, onClose }) {
    const scores = student ? getOfficialScores(student, schoolClass) : [];
    const changes = student?.scoreChanges ?? [];
    const attendance = student?.attendance ?? [];
    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>{student?.name}&apos;s records</DialogTitle>
                    <DialogDescription>
                        What you recorded while they were in this class. It can only be read.
                    </DialogDescription>
                </DialogHeader>
                <Section
                    title="Official scores"
                    none={scores.length === 0 && "They have no official score."}
                >
                    <Rows
                        label="Official scores"
                        rows={scores.map((task) => ({
                            key: task.taskId,
                            name: `${task.termLabel} · ${task.criterionName} · ${task.title}`,
                            value: `${task.score}/${task.maxScore}`,
                        }))}
                    />
                </Section>
                <Section
                    title="Score changes"
                    none={changes.length === 0 && "No saved score was changed."}
                >
                    <ul
                        aria-label="Score changes"
                        className="m-0 flex list-none flex-col gap-3 p-0"
                    >
                        {changes.map((change) => (
                            <ScoreChangeItem key={change.id} change={change} />
                        ))}
                    </ul>
                </Section>
                <Section
                    title="Attendance"
                    none={attendance.length === 0 && "No attendance was marked."}
                >
                    <Rows
                        label="Attendance"
                        rows={attendance.map((mark) => ({
                            key: mark.heldOn,
                            name: formatDay(mark.heldOn),
                            value: MARK_LABELS[mark.status],
                        }))}
                    />
                </Section>
            </DialogContent>
        </Dialog>
    );
}
