// A professor's classes in one semester (spec/roles/professor.md §2, T-JM-65):
// subject code and name, section, rule and number of students, each opening
// its class. The coloured bar only tells the rows apart.
import { Link } from "react-router-dom";
import { ChevronRightIcon, UsersIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getSubjectColor } from "@/lib/subjects";

const COLUMNS = "md:grid md:grid-cols-12 md:items-center md:gap-4";

// title: the semester the classes are in.
export function ClassList({ classes, title }) {
    return (
        <Card className="gap-4">
            <CardHeader className="flex items-center gap-2">
                <h2 className="m-0 type-section-title text-foreground">{title}</h2>
                <Badge variant="secondary" className="rounded-md">
                    {classes.length}
                    <span className="sr-only">{classes.length === 1 ? " class" : " classes"}</span>
                </Badge>
            </CardHeader>
            <CardContent>
                <div
                    aria-hidden="true"
                    className={`hidden border-0 border-b border-solid border-border px-3 pb-3 type-caption tracking-wide text-muted-foreground ${COLUMNS}`}
                >
                    <span className="col-span-4 xl:col-span-5">CLASS</span>
                    <span className="col-span-4">GRADING RULE</span>
                    <span className="col-span-4 xl:col-span-3">STUDENTS</span>
                </div>
                <ul className="m-0 flex list-none flex-col p-0">
                    {classes.map((item, index) => (
                        <li
                            key={item.id}
                            className="border-0 border-b border-solid border-border last:border-b-0"
                        >
                            <Link
                                to={`/professor/classes/${item.id}`}
                                className={`flex flex-col gap-3 rounded-lg px-3 py-4 text-foreground no-underline hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none ${COLUMNS}`}
                            >
                                <span className="flex min-w-0 items-stretch gap-3 md:col-span-4 xl:col-span-5">
                                    <span
                                        aria-hidden="true"
                                        className="w-1 shrink-0 rounded-full bg-(--class-color)"
                                        style={{ "--class-color": getSubjectColor(index) }}
                                    />
                                    <span className="flex min-w-0 flex-col gap-0.5">
                                        <span className="type-small font-semibold text-primary">
                                            {item.subjectCode} · {item.programSection}
                                        </span>
                                        <span className="type-card-title wrap-anywhere">
                                            {item.subjectName}
                                        </span>
                                    </span>
                                </span>
                                <span className="min-w-0 pl-4 type-small wrap-anywhere text-muted-foreground md:col-span-4 md:pl-0">
                                    {item.rule?.ruleName}
                                </span>
                                <span className="flex items-center justify-between gap-3 pl-4 type-small font-semibold md:col-span-4 md:pl-0 xl:col-span-3">
                                    <span className="flex items-center gap-2">
                                        <UsersIcon
                                            aria-hidden="true"
                                            className="size-4 text-muted-foreground"
                                        />
                                        <span>
                                            {item.studentCount}{" "}
                                            {item.studentCount === 1 ? "student" : "students"}
                                        </span>
                                    </span>
                                    <span
                                        aria-hidden="true"
                                        className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-muted text-primary"
                                    >
                                        <ChevronRightIcon className="size-4" />
                                    </span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </CardContent>
        </Card>
    );
}
