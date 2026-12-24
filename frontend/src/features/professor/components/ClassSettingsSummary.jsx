// A finalized class's settings as values, in the same cards as Class settings
// but without their forms (spec/roles/professor.md §15, T-JM-120): the
// details, grading, course outcomes and attendance.
import { Card, CardContent } from "@/components/ui/card";
import { ValueList } from "@/features/professor/components/ValueList";
import {
    ATTENDANCE_LABELS,
    GRADING_PERIOD_LABELS,
    SCHOOL_LEVEL_LABELS,
} from "@/features/professor/lib/classes";
import { getCriterionChoices } from "@/features/professor/lib/outcomes";
import { formatAcademicYear, getSemesterName } from "@/services/semesters";

function SettingsCard({ title, note, items = [] }) {
    return (
        <Card>
            <CardContent className="flex flex-col gap-4">
                <h2 className="m-0 type-section-title text-foreground">{title}</h2>
                {note && <p className="m-0 type-small text-muted-foreground">{note}</p>}
                {items.length > 0 && <ValueList items={items} />}
            </CardContent>
        </Card>
    );
}

// schoolClass: the class, with its rule.
export function ClassSettingsSummary({ schoolClass }) {
    const { attendance } = schoolClass;
    const outcomes = schoolClass.courseOutcomes ?? [];
    const names = new Map(
        getCriterionChoices(schoolClass.rule).map((choice) => [choice.id, choice.name]),
    );
    return (
        <div className="flex flex-col gap-6">
            <SettingsCard
                title="Class details"
                items={[
                    ["Subject code", schoolClass.subjectCode],
                    ["Subject name", schoolClass.subjectName],
                    ["Section", schoolClass.programSection],
                    [
                        "Semester",
                        `${getSemesterName(schoolClass.semester)} ${formatAcademicYear(schoolClass.academicYear)}`,
                    ],
                    ["Units", schoolClass.units],
                    ["Grading rule", schoolClass.rule?.ruleName ?? "—"],
                ]}
            />
            <SettingsCard
                title="Grading"
                items={[
                    ["Grading periods", GRADING_PERIOD_LABELS[schoolClass.gradingPeriods] ?? "—"],
                    ["School level", SCHOOL_LEVEL_LABELS[schoolClass.schoolLevel ?? ""]],
                ]}
            />
            <SettingsCard
                title="Course outcomes"
                note={outcomes.length ? null : "No course outcomes."}
                items={outcomes.map((outcome) => [
                    outcome.label,
                    `${names.get(outcome.criterionKey) ?? "A removed criterion"} · passing mark ${outcome.passingMark} · target ${outcome.target}% of students`,
                ])}
            />
            <SettingsCard
                title="Attendance"
                note={attendance ? null : "This class doesn't take attendance."}
                items={
                    attendance
                        ? Object.entries(ATTENDANCE_LABELS).map(([name, label]) => [
                              label,
                              attendance[name],
                          ])
                        : []
                }
            />
        </div>
    );
}
