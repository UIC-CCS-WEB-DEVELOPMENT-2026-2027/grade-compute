// The students who are no longer in a class, with their records, and when
// students deleted their accounts (spec/roles/professor.md §3, T-JM-161). The
// parts of the class's page that use it share one read.
import { useApiData } from "@/hooks/useApiData";
import { fetchFormerStudents } from "@/services/classes";

// classId: null while the class loads.
export function useFormerStudents(classId) {
    return useApiData(classId === null ? null : ["former-students", classId], (signal) =>
        fetchFormerStudents(classId, { signal }),
    );
}
