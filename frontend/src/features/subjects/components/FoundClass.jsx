// The class a code or an invitation opens (F4): its details, whether the
// student already tracks it in a subject of their own, and what linking that
// subject does. The buttons under it are the form's own.
import { useId } from "react";
import { ProfessorContact } from "@/components/ProfessorContact";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";
import { LinkPreview } from "./LinkPreview";
import { OwnSubjectQuestion } from "./OwnSubjectQuestion";

// What the student should know before joining, besides the details.
function getNotes({ found, mustLink, linked }) {
    return [
        mustLink &&
            `You already added ${linked.subjectCode} yourself this semester, so joining links it to this class.`,
        found.wasInClass &&
            (linked
                ? "You were in this class before. Everything you had in it comes back, and the scores and targets you link replace the older ones."
                : "You were in this class before. Everything you had in it comes back."),
        found.semesterEnded &&
            "This semester has ended, so you can't leave this class after you join.",
    ].filter(Boolean);
}

// joining: useJoinClass. titleRef: for a caller that moves the focus to the class.
export function FoundClass({ joining, titleRef }) {
    const id = useId();
    const { found, mustLink, linked, suggested, answer } = joining;
    const notes = found ? getNotes(joining) : [];
    return (
        <>
            {found && (
                <section
                    aria-labelledby={`${id}-title`}
                    className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
                >
                    <div className="flex flex-col">
                        <span className="type-small tracking-wide text-muted-foreground">
                            {found.subjectCode}
                        </span>
                        <h3
                            ref={titleRef}
                            tabIndex={titleRef && -1}
                            id={`${id}-title`}
                            className="m-0 type-body font-semibold text-foreground"
                        >
                            {found.subjectName}
                        </h3>
                        <span className="type-small text-muted-foreground">
                            {found.professorName}
                        </span>
                        <ProfessorContact of={found} />
                    </div>
                    <dl className="m-0 flex flex-col gap-1 type-small">
                        {[
                            ["Section", found.programSection],
                            [
                                "Semester",
                                `${getSemesterName(found.semester)}, ${formatAcademicYear(found.academicYear)}`,
                            ],
                            ["Grading rule", found.ruleName],
                        ].map(([term, value]) => (
                            <div key={term} className="flex flex-wrap gap-x-2">
                                <dt className="text-muted-foreground">{term}:</dt>
                                <dd className="m-0 text-foreground">{value}</dd>
                            </div>
                        ))}
                    </dl>
                    {notes.length > 0 && (
                        <div className="flex flex-col gap-2 border-t border-border pt-3">
                            {notes.map((note) => (
                                <p key={note} className="m-0 type-small text-foreground">
                                    {note}
                                </p>
                            ))}
                        </div>
                    )}
                    {!mustLink && found.ownSubjects.length > 0 && (
                        <OwnSubjectQuestion
                            suggested={suggested}
                            others={found.ownSubjects.filter((own) => own !== suggested)}
                            choice={answer.choice}
                            otherId={answer.otherId}
                            error={joining.answerError}
                            onChange={joining.chooseSubject}
                        />
                    )}
                </section>
            )}

            {linked && (
                <LinkPreview
                    found={found}
                    ownSubject={linked}
                    outcomes={joining.outcomes}
                    missingRequest={joining.missingRequest}
                    onChange={joining.chooseOutcome}
                />
            )}

            <ServerStartingNotice show={joining.isSlow} className="m-0" />
            {joining.error && (
                <Alert variant="destructive" aria-live="assertive">
                    <AlertDescription className="text-destructive">
                        {joining.error}
                    </AlertDescription>
                </Alert>
            )}
        </>
    );
}
