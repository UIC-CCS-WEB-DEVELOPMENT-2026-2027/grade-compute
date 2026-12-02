// A student's attendance in a class (spec/roles/professor.md §10, T-JM-69):
// absences count each absence and each late with the class's weights, and the
// status is Active, Consult (above the first threshold) or Drop (above the
// second). Attendance never changes a grade. Pure functions.

// A class's settings when attendance is first turned on.
export const DEFAULT_ATTENDANCE = {
    absentWeight: 1,
    lateWeight: 0.5,
    consultAfter: 3,
    dropAfter: 6,
};

// statuses: the student's mark for each session ("present", "late", "absent"
// or null for not marked). settings: the class's attendance settings.
export function getAttendanceSummary(statuses, settings) {
    const count = (status) => statuses.filter((item) => item === status).length;
    const absent = count("absent");
    const late = count("late");
    const absences = absent * settings.absentWeight + late * settings.lateWeight;
    const status =
        absences > settings.dropAfter
            ? "Drop"
            : absences > settings.consultAfter
              ? "Consult"
              : "Active";
    return {
        present: count("present"),
        late,
        absent,
        unmarked: statuses.filter((item) => !item).length,
        absences,
        status,
    };
}
