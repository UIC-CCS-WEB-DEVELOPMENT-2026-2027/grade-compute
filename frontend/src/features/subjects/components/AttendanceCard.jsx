// The student's own attendance on Subject Detail (spec/roles/professor.md §10,
// T-JM-69): their absences and status (Active, Consult or Drop), and each
// session's mark. Shown only when the class takes attendance. Attendance
// doesn't change the grade. Read from GET /api/enrolments/{id}/attendance.
import { CalendarXIcon } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DotBadge } from "@/components/DotBadge";
import { LoadError } from "@/components/LoadError";
import { useApiData } from "@/hooks/useApiData";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { getAttendanceSummary } from "@/lib/attendance";
import { fetchMyAttendance } from "@/services/enrolments";

const MARK_LABELS = { present: "Present", late: "Late", absent: "Absent" };
const STATUS_TONES = { Active: "passing", Consult: "warning", Drop: "below" };
const STATUS_NOTES = {
    Active: () => "You're within the class's allowed absences.",
    Consult: (teacher) =>
        `You're past the class's limit before a consultation. Talk to your ${teacher}.`,
    Drop: (teacher) => `You're past the class's limit for dropping. Talk to your ${teacher}.`,
};

function formatDate(heldOn) {
    return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" }).format(
        new Date(`${heldOn}T00:00:00Z`),
    );
}

// enrolmentId: the student's subject.
export function AttendanceCard({ enrolmentId }) {
    const teacher = useTeacherWord();
    const read = useApiData(["attendance", "mine", enrolmentId], (signal) =>
        fetchMyAttendance(enrolmentId, { signal }),
    );
    const data = read.data;
    if (data && data.settings === null) return null;

    let body;
    let status = null;
    if (read.error && !data) {
        body = <LoadError what="Your attendance" error={read.error} onRetry={read.reload} />;
    } else if (!data) {
        body = <Skeleton className="h-24 w-full" />;
    } else if (data.sessions.length === 0) {
        body = (
            <p className="m-0 type-small text-muted-foreground">
                No sessions yet. Your {teacher}'s attendance shows here.
            </p>
        );
    } else {
        const summary = getAttendanceSummary(
            data.sessions.map((session) => session.status),
            data.settings,
        );
        status = summary.status;
        body = (
            <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                        <CalendarXIcon aria-hidden="true" className="size-5" />
                    </span>
                    <span className="type-card-title text-foreground">
                        {summary.absences} {summary.absences === 1 ? "absence" : "absences"}
                    </span>
                </div>
                <p className="m-0 type-small text-muted-foreground">
                    {STATUS_NOTES[status](teacher)} An absence counts {data.settings.absentWeight}{" "}
                    and a late {data.settings.lateWeight}.
                </p>
                <ul className="m-0 list-none divide-y divide-border rounded-lg border border-border p-0">
                    {data.sessions.map((session) => (
                        <li
                            key={session.heldOn}
                            className="flex justify-between gap-3 px-4 py-2.5 type-small"
                        >
                            <span className="text-foreground">{formatDate(session.heldOn)}</span>
                            <span className="text-muted-foreground">
                                {MARK_LABELS[session.status] ?? "Not marked"}
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
        );
    }

    return (
        <Card className="mt-6">
            <CardHeader className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="m-0 type-section-title text-foreground">Attendance</h2>
                    <p className="m-0 mt-1.5 type-small text-muted-foreground">
                        Your {teacher}'s record. It doesn't change your grade.
                    </p>
                </div>
                {status && <DotBadge tone={STATUS_TONES[status]}>{status}</DotBadge>}
            </CardHeader>
            <CardContent>{body}</CardContent>
        </Card>
    );
}
