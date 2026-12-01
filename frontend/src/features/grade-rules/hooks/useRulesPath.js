// Where the rule pages live for the signed-in user (T-JM-70): a professor's
// at /professor/rules, a student's at /student/rules. The same list and editor
// serve both (spec/roles/professor.md §4, F10).
import { useSession } from "@/hooks/useSession";

export function useRulesPath() {
    const { user } = useSession();
    return user?.role === "professor" ? "/professor/rules" : "/student/rules";
}
