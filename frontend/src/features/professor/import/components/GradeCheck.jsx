// The file's own grades beside the ones the class's rule gives: a warning only
// (spec/roles/professor.md §12, "The grade check").
import { CheckSection } from "@/features/professor/import/components/CheckSection";
import { formatGrade } from "@/lib/format";

const CAUSES = {
    fileCountsEmpty: "Your file counts empty scores as 0. This class's rule doesn't.",
    ruleCountsEmpty: "This class's rule counts empty scores as 0. Your file doesn't.",
    emptyTasks:
        "Your file counts its tasks with no scores as 0. Add them too if you want the same grades.",
};

// grades: checkGrades'. terms: the class's.
export function GradeCheck({ grades, terms }) {
    const named = grades.terms.map((item) => ({
        ...item,
        label: terms.length > 1 ? `${terms.find(({ key }) => key === item.term).label} ` : "",
    }));
    const lists = named
        .filter(({ different }) => different.length)
        .map(({ id, label, different }) => ({
            title: label ? `${label.trim()} grades that differ` : "Grades that differ",
            items: different.map(({ name, file, grade }, index) => ({
                key: `${id}-${index}`,
                text: `${name}: ${formatGrade(file)} in your file, ${formatGrade(grade)} here`,
            })),
        }));
    return (
        <CheckSection
            title="Grades"
            summary={
                named.length
                    ? named.map(
                          ({ same, compared, label }) =>
                              `${same} of ${compared} ${label}grades match your file.`,
                      )
                    : "This file has no grades to compare."
            }
            lists={lists}
        >
            {grades.cause && (
                <p className="m-0 type-small text-highlight-text">{CAUSES[grades.cause]}</p>
            )}
            {!grades.cause && lists.length > 0 && (
                <p className="m-0 type-small text-highlight-text">
                    Look at the ones that differ before you import. The class&apos;s rule, a weight
                    or a column may not be the same as in your file.
                </p>
            )}
        </CheckSection>
    );
}
