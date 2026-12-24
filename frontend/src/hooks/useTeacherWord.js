// What the shared pieces call the person who teaches a class: "teacher" in
// Simple view (F29), "professor" in Standard.
import { useSimpleView } from "@/hooks/useSimpleView";

export function useTeacherWord() {
    return useSimpleView() ? "teacher" : "professor";
}
