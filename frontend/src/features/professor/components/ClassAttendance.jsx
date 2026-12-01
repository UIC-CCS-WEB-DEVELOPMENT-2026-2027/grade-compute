// A class's Attendance tab (spec/roles/professor.md §10, T-JM-69): add a
// session on a date, mark each student present, late or absent for it, and
// each student's absences and status (Active, Consult or Drop).
import { useId, useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { LoadError } from "@/components/LoadError";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { getAttendanceSummary } from "@/lib/attendance";
import {
    addSession,
    deleteSession,
    fetchAttendance,
    fetchRoster,
    saveMarks,
} from "@/services/classes";

const MARKS = [
    ["present", "Present"],
    ["late", "Late"],
    ["absent", "Absent"],
];

// Today in Manila, as "2026-11-10".
function today() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
}

function formatDate(heldOn) {
    return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" }).format(
        new Date(`${heldOn}T00:00:00Z`),
    );
}

const STATUS_VARIANTS = { Active: "secondary", Consult: "outline", Drop: "destructive" };

// schoolClass: the class, with its attendance settings.
export function ClassAttendance({ schoolClass }) {
    const id = useId();
    const sessionsRead = useApiData(["attendance", schoolClass.id], (signal) =>
        fetchAttendance(schoolClass.id, { signal }),
    );
    const rosterRead = useApiData(["roster", schoolClass.id], (signal) =>
        fetchRoster(schoolClass.id, { signal }),
    );
    const [date, setDate] = useState(today);
    const [dateError, setDateError] = useState("");
    const [chosenId, setChosenId] = useState(null);
    const [edits, setEdits] = useState({});
    const [status, setStatus] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);
    const add = useApiAction((heldOn) => addSession(schoolClass.id, heldOn));
    const save = useApiAction((sessionId, marks) => saveMarks(sessionId, marks));
    const remove = useApiAction(deleteSession);

    const sessions = sessionsRead.data;
    const roster = rosterRead.data;
    if ((sessionsRead.error && !sessions) || (rosterRead.error && !roster)) {
        return (
            <LoadError
                what="The attendance"
                error={sessionsRead.error ?? rosterRead.error}
                onRetry={() => {
                    sessionsRead.reload();
                    rosterRead.reload();
                }}
            />
        );
    }
    if (!sessions || !roster) {
        return (
            <div className="flex flex-col gap-4" aria-busy="true">
                <span role="status" className="sr-only">
                    Loading the attendance…
                </span>
                <ServerStartingNotice show={sessionsRead.isSlow || rosterRead.isSlow} />
                <Skeleton className="h-48 w-full" />
            </div>
        );
    }

    const session = sessions.find((item) => item.id === chosenId) ?? sessions.at(-1) ?? null;
    const markOf = (entry) =>
        entry.id in edits ? edits[entry.id] : (session?.marks?.[entry.id] ?? null);

    async function handleAdd(event) {
        event.preventDefault();
        setDateError("");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
            return setDateError("Choose the date of the session.");
        const result = await add.run(date);
        if (result.ok) {
            setChosenId(result.data.id);
            setEdits({});
            setStatus("");
        } else if (result.error) {
            setDateError(result.error.fieldErrors?.heldOn ?? result.error.message);
        }
    }

    async function handleSave() {
        const marks = Object.entries(edits).map(([enrolmentId, mark]) => ({
            enrolmentId: Number(enrolmentId),
            status: mark,
        }));
        if (!marks.length) return setStatus("Nothing to save.");
        const result = await save.run(session.id, marks);
        if (result.ok) {
            setEdits({});
            setStatus("Marks saved.");
        } else if (result.error) {
            setStatus(result.error.message);
        }
    }

    return (
        <div className="flex flex-col gap-6">
            <Card>
                <CardContent>
                    <form
                        className="flex flex-wrap items-end gap-3"
                        onSubmit={handleAdd}
                        noValidate
                    >
                        <Field data-invalid={Boolean(dateError)} className="w-auto">
                            <FieldLabel htmlFor={`${id}-date`}>Session date</FieldLabel>
                            <Input
                                id={`${id}-date`}
                                type="date"
                                value={date}
                                aria-invalid={Boolean(dateError)}
                                onChange={(event) => {
                                    setDate(event.target.value);
                                    setDateError("");
                                }}
                            />
                            {dateError && <FieldError>{dateError}</FieldError>}
                        </Field>
                        <Button type="submit" disabled={add.pending}>
                            {add.pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                            Add session
                        </Button>
                    </form>
                </CardContent>
            </Card>

            {sessions.length === 0 ? (
                <EmptyState
                    title="No sessions yet"
                    description="Add the date of each class meeting to take its attendance."
                />
            ) : roster.length === 0 ? (
                <EmptyState
                    title="No students yet"
                    description="Students show here once they join the class."
                />
            ) : (
                <>
                    <Card>
                        <CardContent className="flex flex-col gap-4">
                            <div className="flex flex-wrap items-end justify-between gap-3">
                                <Field className="w-auto">
                                    <FieldLabel htmlFor={`${id}-session`}>Session</FieldLabel>
                                    <NativeSelect
                                        id={`${id}-session`}
                                        value={session.id}
                                        onChange={(event) => {
                                            setChosenId(Number(event.target.value));
                                            setEdits({});
                                            setStatus("");
                                        }}
                                    >
                                        {sessions.map((item) => (
                                            <NativeSelectOption key={item.id} value={item.id}>
                                                {formatDate(item.heldOn)}
                                            </NativeSelectOption>
                                        ))}
                                    </NativeSelect>
                                </Field>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setIsDeleting(true)}
                                >
                                    Delete session
                                </Button>
                            </div>
                            <ul
                                className="m-0 flex list-none flex-col gap-3 p-0"
                                aria-label="Marks"
                            >
                                {roster.map((entry) => (
                                    <li
                                        key={entry.id}
                                        className="flex flex-wrap items-center justify-between gap-2"
                                    >
                                        <span className="type-body wrap-anywhere text-foreground">
                                            {entry.name}
                                        </span>
                                        <ToggleGroup
                                            aria-label={`${entry.name}'s mark`}
                                            value={markOf(entry) ? [markOf(entry)] : []}
                                            onValueChange={(value) => {
                                                setEdits((current) => ({
                                                    ...current,
                                                    [entry.id]: value[0] ?? null,
                                                }));
                                                setStatus("");
                                            }}
                                            spacing={1}
                                        >
                                            {MARKS.map(([value, label]) => (
                                                <ToggleGroupItem
                                                    key={value}
                                                    value={value}
                                                    variant="outline"
                                                    className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                                                >
                                                    {label}
                                                </ToggleGroupItem>
                                            ))}
                                        </ToggleGroup>
                                    </li>
                                ))}
                            </ul>
                            <div className="flex flex-wrap items-center gap-3">
                                <Button type="button" onClick={handleSave} disabled={save.pending}>
                                    {save.pending && (
                                        <Spinner data-icon="inline-start" aria-hidden="true" />
                                    )}
                                    Save marks
                                </Button>
                                <p
                                    role="status"
                                    className="m-0 type-small text-muted-foreground empty:hidden"
                                >
                                    {status}
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="flex flex-col gap-3">
                            <h3 className="m-0 type-card-title text-foreground">Absences</h3>
                            <ul className="m-0 flex list-none flex-col gap-2 p-0">
                                {roster.map((entry) => {
                                    const summary = getAttendanceSummary(
                                        sessions.map((item) => item.marks?.[entry.id] ?? null),
                                        schoolClass.attendance,
                                    );
                                    return (
                                        <li
                                            key={entry.id}
                                            className="flex flex-wrap items-center justify-between gap-2 type-small"
                                        >
                                            <span className="text-foreground">{entry.name}</span>
                                            <span className="flex items-center gap-2 text-muted-foreground">
                                                {summary.absences} absences ({summary.absent}{" "}
                                                absent, {summary.late} late)
                                                <Badge variant={STATUS_VARIANTS[summary.status]}>
                                                    {summary.status}
                                                </Badge>
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </CardContent>
                    </Card>
                </>
            )}
            <ServerStartingNotice show={add.isSlow || save.isSlow} className="m-0" />

            <AlertDialog
                open={isDeleting}
                onOpenChange={(open) => !open && !remove.pending && setIsDeleting(false)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Delete the session on {session ? formatDate(session.heldOn) : ""}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>Its marks are deleted too.</AlertDialogDescription>
                        {remove.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {remove.error.message}
                            </p>
                        )}
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={remove.pending}>Keep it</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={remove.pending}
                            onClick={async () => {
                                const result = await remove.run(session.id);
                                if (!result.ok) return;
                                setIsDeleting(false);
                                setChosenId(null);
                                setEdits({});
                            }}
                        >
                            {remove.pending && (
                                <Spinner data-icon="inline-start" aria-hidden="true" />
                            )}
                            Delete session
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
