// "No longer in this class" on the Students tab (spec/roles/professor.md §3,
// T-JM-161), folded: each student who left or was removed, with their official
// grades and records, and Allow to rejoin for one the professor removed. Then
// how many students deleted their accounts. With neither, nothing shows.
import { useState } from "react";
import { DisclosureTrigger } from "@/components/DisclosureTrigger";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import { DeletedAccountsNote } from "@/features/professor/components/DeletedAccountsNote";
import { FormerStudentRecords } from "@/features/professor/components/FormerStudentRecords";
import { OfficialGrades } from "@/features/professor/components/OfficialGrades";
import { useFormerStudents } from "@/features/professor/hooks/useFormerStudents";
import { isFinalized } from "@/features/professor/lib/gradeStatus";
import { getFormerGrades } from "@/features/professor/lib/roster";
import { useApiAction } from "@/hooks/useApiAction";
import { formatDate } from "@/lib/format";
import { allowToRejoin } from "@/services/classes";

// schoolClass: the class, with its rule.
export function FormerStudents({ schoolClass }) {
    const read = useFormerStudents(schoolClass.id);
    // The student stays set while the dialog closes.
    const [chosen, setChosen] = useState(null);
    const [isOpen, setIsOpen] = useState(false);
    const [allowing, setAllowing] = useState(null);
    const [message, setMessage] = useState("");
    const allow = useApiAction((studentId) => allowToRejoin(schoolClass.id, studentId));

    if (read.error && !read.data) {
        return (
            <LoadError
                what="The students who left this class"
                error={read.error}
                onRetry={read.reload}
            />
        );
    }
    const { students, deletedAccounts } = read.data ?? { students: [], deletedAccounts: [] };

    async function handleAllow(student) {
        setAllowing(student.studentId);
        setMessage("");
        const result = await allow.run(student.studentId);
        if (!result.ok) return;
        setMessage(`${student.name} can use the class code again.`);
        read.setData((current) => ({
            ...current,
            students: current.students.map((item) =>
                item.id === student.id ? { ...item, endedBy: "allowed" } : item,
            ),
        }));
    }

    return (
        <>
            {students.length > 0 && (
                <Collapsible
                    render={<section aria-label="No longer in this class" />}
                    className="flex flex-col gap-3"
                >
                    <DisclosureTrigger className="-ml-2 self-start">
                        No longer in this class
                        <Badge variant="secondary" className="rounded-md">
                            {students.length}
                        </Badge>
                    </DisclosureTrigger>
                    <CollapsibleContent className="flex flex-col gap-3">
                        <ul className="m-0 flex list-none flex-col gap-3 p-0">
                            {students.map((student) => (
                                <li
                                    key={student.id}
                                    className="grid gap-4 rounded-xl border border-border bg-card p-4 md:grid-cols-2 xl:grid-cols-12 xl:items-center"
                                >
                                    <div className="flex min-w-0 flex-col gap-0.5 xl:col-span-4">
                                        <span className="type-card-title wrap-anywhere text-foreground">
                                            {student.name}
                                        </span>
                                        <span className="type-small wrap-anywhere text-muted-foreground">
                                            {student.email}
                                        </span>
                                        <span className="type-small text-muted-foreground">
                                            {student.endedBy === "student"
                                                ? "Left on"
                                                : "Removed on"}{" "}
                                            {formatDate(student.endedAt)}
                                        </span>
                                    </div>
                                    <OfficialGrades
                                        {...getFormerGrades(student, schoolClass)}
                                        schoolClass={schoolClass}
                                        className="md:order-last md:col-span-2 xl:order-none xl:col-span-5"
                                    />
                                    <div className="flex flex-wrap gap-2 md:justify-end xl:col-span-3">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            aria-label={`See ${student.name}'s records`}
                                            onClick={() => {
                                                setChosen(student);
                                                setIsOpen(true);
                                            }}
                                        >
                                            See records
                                        </Button>
                                        {student.endedBy === "professor" &&
                                            !isFinalized(schoolClass) && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    disabled={allow.pending}
                                                    aria-label={`Allow ${student.name} to rejoin`}
                                                    onClick={() => handleAllow(student)}
                                                >
                                                    {allow.pending &&
                                                        allowing === student.studentId && (
                                                            <Spinner
                                                                data-icon="inline-start"
                                                                aria-hidden="true"
                                                            />
                                                        )}
                                                    Allow to rejoin
                                                </Button>
                                            )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                        <p
                            role="status"
                            className="m-0 type-small text-muted-foreground empty:hidden"
                        >
                            {message}
                        </p>
                        {allow.error && (
                            <p role="alert" className="m-0 type-small text-destructive">
                                {allow.error.message}
                            </p>
                        )}
                        <ServerStartingNotice show={allow.isSlow} className="m-0 empty:-mt-3" />
                    </CollapsibleContent>
                </Collapsible>
            )}
            <DeletedAccountsNote dates={deletedAccounts} />
            <FormerStudentRecords
                student={chosen}
                open={isOpen}
                schoolClass={schoolClass}
                onClose={() => setIsOpen(false)}
            />
        </>
    );
}
