// What shows under a professor's name (F3, T-JM-171): their email and, until
// they are verified, "Not verified" and what that means. Nothing for a
// professor's name the student typed for their own subject.
import { NotVerifiedBadge } from "@/components/NotVerifiedBadge";
import { useTeacherWord } from "@/hooks/useTeacherWord";
import { cn } from "@/lib/utils";

// of: the API's class, preview or invitation (professorEmail,
// professorVerified). isShort: the badge without its explanation, in a list.
export function ProfessorContact({ of, isShort = false, className }) {
    const teacher = useTeacherWord();
    if (!of.professorEmail) return null;
    const isNotVerified = of.professorVerified === false;
    return (
        <span className={cn("flex flex-col gap-1 type-small text-muted-foreground", className)}>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0 wrap-anywhere">{of.professorEmail}</span>
                {isNotVerified && <NotVerifiedBadge />}
            </span>
            {isNotVerified && !isShort && (
                <span>
                    CompUGrade hasn&apos;t confirmed that this person is a {teacher}. If you
                    don&apos;t know this email, ask your school.
                </span>
            )}
        </span>
    );
}
