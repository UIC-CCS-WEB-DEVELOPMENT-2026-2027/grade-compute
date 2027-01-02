// The file's dates and marks beside the class's (spec/roles/professor.md §12,
// "Import attendance"). Nothing for a file without attendance.
import { CheckSection } from "@/features/professor/import/components/CheckSection";
import { describeAttendance } from "@/features/professor/import/lib/describeAttendance";

// match, classData: useClassImport's.
export function ImportAttendance({ match, classData }) {
    const found = describeAttendance(match, classData);
    if (!found) return null;
    return (
        <CheckSection title="Attendance" summary={found.summary} lists={found.lists}>
            {found.notes.map((note) => (
                <p key={note} className="m-0 type-small text-highlight-text">
                    {note}
                </p>
            ))}
        </CheckSection>
    );
}
