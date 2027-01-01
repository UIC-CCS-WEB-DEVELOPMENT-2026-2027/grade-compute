// The import's first screen once a file is read: everything that was found,
// before anything is changed (spec/roles/professor.md §12).
import { CheckSection } from "@/features/professor/import/components/CheckSection";
import { GradeCheck } from "@/features/professor/import/components/GradeCheck";
import { ImportAttendance } from "@/features/professor/import/components/ImportAttendance";
import { ImportSheets } from "@/features/professor/import/components/ImportSheets";
import { ImportTasks } from "@/features/professor/import/components/ImportTasks";
import { describeScores, describeStudents } from "@/features/professor/import/lib/describeMatch";
import { getRuleSettings } from "@/lib/ruleSettings";

// imported: useClassImport's. reviewTerms: the keys of the terms under review.
// ruleLock, making: RuleOffer's.
export function ImportCheck({ imported, reviewTerms, ruleLock, making }) {
    const { match, grades, classData, choices } = imported;
    const students = describeStudents(match);
    const scores = describeScores(match, classData);
    return (
        <div className="flex flex-col gap-3">
            <ImportSheets
                parts={match.parts}
                unused={match.unused}
                terms={classData.terms}
                closedTerms={classData.closedTerms}
                reviewTerms={reviewTerms}
                onChange={imported.setTerm}
            />
            <ImportTasks
                match={match}
                added={choices.added}
                countsEmpty={getRuleSettings(classData.rule).emptyTasks === "zero"}
                onAdd={imported.setAdded}
                ruleLock={ruleLock}
                making={making}
            />
            <CheckSection title="Students" summary={students.summary} lists={students.lists}>
                {students.nameless && (
                    <p className="m-0 type-small text-highlight-text">{students.nameless}</p>
                )}
            </CheckSection>
            <CheckSection title="Scores" summary={scores.summary} lists={scores.lists} />
            <ImportAttendance match={match} classData={classData} />
            <GradeCheck grades={grades} terms={classData.terms} />
        </div>
    );
}
