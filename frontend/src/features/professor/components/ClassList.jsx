// A professor's classes in one semester (spec/roles/professor.md §2, T-JM-65):
// subject code and name, section, number of students and rule, each opening
// its class.
import { Link } from "react-router-dom";
import { ChevronRightIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function ClassList({ classes }) {
    return (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {classes.map((item) => (
                <li key={item.id}>
                    <Link
                        to={`/professor/classes/${item.id}`}
                        className="flex min-h-11 items-center gap-4 rounded-xl border border-border bg-card p-4 text-foreground no-underline hover:border-primary focus-visible:border-primary"
                    >
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                            <span className="type-caption tracking-wide text-muted-foreground">
                                {item.subjectCode} · {item.programSection}
                            </span>
                            <span className="type-card-title wrap-anywhere">
                                {item.subjectName}
                            </span>
                            <span className="type-small text-muted-foreground wrap-anywhere">
                                {item.rule?.ruleName}
                            </span>
                        </span>
                        <Badge variant="secondary" className="shrink-0">
                            {item.studentCount} {item.studentCount === 1 ? "student" : "students"}
                        </Badge>
                        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0" />
                    </Link>
                </li>
            ))}
        </ul>
    );
}
