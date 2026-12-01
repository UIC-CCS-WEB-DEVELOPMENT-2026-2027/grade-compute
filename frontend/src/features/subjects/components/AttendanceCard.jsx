// The student's own attendance on Subject Detail (spec/roles/professor.md §10,
// T-JM-69): their absences and status (Active, Consult or Drop), and each
// session's mark. Shown only when the class takes attendance. Attendance
// doesn't change the grade. Read from GET /api/enrolments/{id}/attendance.
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadError } from "@/components/LoadError";
import { useApiData } from "@/hooks/useApiData";
import { getAttendanceSummary } from "@/lib/attendance";
import { fetchMyAttendance } from "@/services/enrolments";

const MARK_LABELS = { present: "Present", late: "Late", absent: "Absent" };
const STATUS_VARIANTS = { Active: "secondary", Consult: "outline", Drop: "destructive" };
const STATUS_NOTES = {
    Active: "You're within the class's allowed absences.",
    Consult: "You're past the class's limit before a consultation. Talk to your professor.",
    Drop: "You're past the class's limit for dropping. Talk to your professor.",
};

function formatDate(heldOn) {
    return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" }).format(
        new Date(`${heldOn}T00:00:00Z`),
    );
}

// enrolmentId: the student's subject.
export function AttendanceCard({ enrolmentId }) {
    const read = useApiData(["attendance", "mine", enrolmentId], (signal) =>
        fetchMyAttendance(enrolmentId, { signal }),
    );
    const data = read.data;
    if (data && data.settings === null) return null;

    let body;
    if (read.error && !data) {
        body = <LoadError what="Your attendance" error={read.error} onRetry={read.reload} />;
    } else if (!data) {
        body = <Skeleton className="h-24 w-full" />;
    } else if (data.sessions.length === 0) {
        body = (
            <p className="m-0 type-small text-muted-foreground">
                No sessions yet. Your professor's attendance shows here.
            </p>
        );
    } else {
        const summary = getAttendanceSummary(
            data.sessions.map((session) => session.status),
            data.settings,
        );
        body = (
            <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-3">
                    <span className="type-card-title text-foreground">
                        {summary.absences} {summary.absences === 1 ? "absence" : "absences"}
                    </span>
                    <Badge variant={STATUS_VARIANTS[summary.status]}>{summary.status}</Badge>
                </div>
                <p className="m-0 type-small text-muted-foreground">
                    {STATUS_NOTES[summary.status]} An absence counts {data.settings.absentWeight}{" "}
                    and a late {data.settings.lateWeight}.
                </p>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                    {data.sessions.map((session) => (
                        <li key={session.heldOn} className="flex justify-between gap-3 type-small">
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
        <Card className="mt-8">
            <CardHeader className="flex flex-col gap-1">
                <h2 className="m-0 type-section-title text-foreground">Attendance</h2>
                <p className="m-0 type-small text-muted-foreground">
                    Your professor's record. It doesn't change your grade.
                </p>
            </CardHeader>
            <CardContent>{body}</CardContent>
        </Card>
    );
}
