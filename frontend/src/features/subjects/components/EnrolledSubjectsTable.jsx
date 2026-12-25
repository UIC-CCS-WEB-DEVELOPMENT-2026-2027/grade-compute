// The Enrolled Subjects table used on the Dashboard and My Subjects pages.
// Rows come from getEnrolledSubjects() in lib/subjects.js.
// It also holds the "+ Add subject" button and form, so both pages add
// subjects the same way: added by the student, or joined with a professor's
// class code (F4).
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRightIcon, LockIcon, SearchIcon } from "lucide-react";
import { AddSubjectForm } from "./AddSubjectForm";
import { JoinClassForm } from "./JoinClassForm";
import { DotBadge } from "@/components/DotBadge";
import { EmptyState } from "@/components/EmptyState";
import { GradeStatusBadge } from "@/components/GradeStatusBadge";
import { NotVerifiedBadge } from "@/components/NotVerifiedBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { formatGrade } from "@/lib/format";
import { RULE_PROBLEM_SHORT } from "@/lib/rules";
import { PASSING_GRADE, getSubjectColor } from "@/lib/subjects";

// The line under the official grade: whether the final grade is released (F27).
function describeOfficialGrade({ stage, officialGrade, ruleProblem }) {
    if (ruleProblem) return "Can't be worked out";
    if (stage === "review") return "Final grade, under review";
    if (stage === "final") {
        return (
            <span className="inline-flex items-center gap-1">
                <LockIcon aria-hidden="true" className="size-3.5" />
                Final grade
            </span>
        );
    }
    return officialGrade === null ? "Not posted yet" : "Posted by professor";
}

// The table's empty state (F23): no subjects yet, nothing needing attention,
// or nothing matching the search or filter, each with its way forward.
function SubjectsEmptyState({
    hasSubjects,
    semesterLabel,
    query,
    filter,
    canAdd,
    onAdd,
    onClearSearch,
    onShowAll,
}) {
    if (!hasSubjects) {
        return (
            <EmptyState
                title={semesterLabel ? `No subjects in ${semesterLabel}` : "No subjects yet"}
                description={
                    !canAdd
                        ? "The subjects you took this semester show here."
                        : semesterLabel
                          ? "Add a subject for this semester to track its grades."
                          : "Add the subjects you're taking this semester to track their grades."
                }
                actions={canAdd && <Button onClick={onAdd}>Add subject</Button>}
            />
        );
    }
    if (filter === "attention" && !query) {
        return (
            <EmptyState
                title="Nothing needs attention"
                description={`Subjects below the ${PASSING_GRADE}% passing grade show here.`}
            />
        );
    }
    return (
        <EmptyState
            title="No subjects match"
            description="Try another search, or show all subjects."
            actions={
                <>
                    {query && (
                        <Button variant="outline" onClick={onClearSearch}>
                            Clear search
                        </Button>
                    )}
                    {filter !== "all" && (
                        <Button variant="outline" onClick={onShowAll}>
                            Show all subjects
                        </Button>
                    )}
                </>
            }
        />
    );
}

// subjects: rows from getEnrolledSubjects(), or undefined while the
// enrolments load (the table shows its shape).
// subtitle: line under the title.
// enrolments / initialSection: passed to AddSubjectForm.
// onSubjectAdded(enrolment): called after the form saves a subject.
// addRequest: a count the page raises to open the form from elsewhere (the
// Dashboard's empty grade history); the form opens with focus in it.
// semesterLabel: names the semester in the empty state (My Subjects).
// canAdd: false for another semester than the current one, where nothing can
// be added (F27).
export function EnrolledSubjectsTable({
    subjects: rows,
    subtitle = "All your subjects for the current semester.",
    enrolments,
    initialSection = "",
    onSubjectAdded,
    addRequest = 0,
    semesterLabel,
    canAdd = true,
}) {
    const navigate = useNavigate();
    const isLoading = rows === undefined;
    const subjects = rows ?? [];
    const [activeFilter, setActiveFilter] = useState("all");
    const [search, setSearch] = useState("");
    const [showForm, setShowForm] = useState(false);
    // "add": the student adds the subject; "join": they join with a class code.
    const [addMode, setAddMode] = useState("add");
    const [seenRequest, setSeenRequest] = useState(0);
    const [focusRequest, setFocusRequest] = useState(0);
    if (addRequest !== seenRequest) {
        setSeenRequest(addRequest);
        openFormWithFocus();
    }

    const needsAttentionCount = subjects.filter((row) => row.status === "below").length;
    const query = search.trim().toLowerCase();
    const visibleSubjects = subjects.filter((row) => {
        if (activeFilter === "attention" && row.status !== "below") return false;
        const text = `${row.subjectCode} ${row.subjectName} ${row.professor}`.toLowerCase();
        return text.includes(query);
    });

    // Opens the form and puts focus in it (a button outside the form's own).
    function openFormWithFocus() {
        setShowForm(true);
        setAddMode("add");
        setFocusRequest((count) => count + 1);
    }

    function closeForm() {
        setShowForm(false);
        setAddMode("add");
        setFocusRequest(0);
    }

    function handleAdded(enrolment) {
        closeForm();
        onSubjectAdded?.(enrolment);
    }

    return (
        <Card className="mt-8 gap-6" role="region" aria-labelledby="enrolled-subjects-title">
            <CardHeader className="flex items-start justify-between gap-4 max-sm:flex-col max-sm:items-stretch">
                <div>
                    <div className="flex items-center gap-2">
                        <h2
                            className="m-0 type-section-title text-foreground"
                            id="enrolled-subjects-title"
                        >
                            Enrolled Subjects
                        </h2>
                        <Badge variant="secondary" className="rounded-md">
                            {isLoading ? <Skeleton className="size-3" /> : subjects.length}
                        </Badge>
                        {isLoading && (
                            <span role="status" className="sr-only">
                                Loading your subjects…
                            </span>
                        )}
                    </div>
                    <p className="mt-1.5 type-small text-muted-foreground">{subtitle}</p>
                </div>
                {canAdd && (
                    <Button
                        variant={showForm ? "outline" : "default"}
                        className={cn("shrink-0", showForm && "text-primary")}
                        onClick={() => (showForm ? closeForm() : setShowForm(true))}
                        aria-expanded={showForm}
                    >
                        {showForm ? "Close form" : "+ Add subject"}
                    </Button>
                )}
            </CardHeader>

            <CardContent className="@container flex flex-col gap-6">
                {canAdd && showForm && (
                    <div className="flex flex-col gap-3">
                        <Tabs value={addMode} onValueChange={setAddMode}>
                            <TabsList
                                aria-label="How to add the subject"
                                className="h-auto max-sm:w-full"
                            >
                                {[
                                    ["add", "Add it yourself"],
                                    ["join", "Join with a class code"],
                                ].map(([value, label]) => (
                                    <TabsTrigger
                                        key={value}
                                        value={value}
                                        className="min-h-control-sm px-3 py-1 whitespace-normal sm:whitespace-nowrap"
                                    >
                                        {label}
                                    </TabsTrigger>
                                ))}
                            </TabsList>
                        </Tabs>
                        {addMode === "join" ? (
                            <JoinClassForm onCancel={closeForm} onJoined={handleAdded} />
                        ) : (
                            <AddSubjectForm
                                enrolments={enrolments}
                                initialSection={initialSection}
                                onCancel={closeForm}
                                focusRequest={focusRequest}
                                onAdded={handleAdded}
                            />
                        )}
                    </div>
                )}

                <div className="flex items-center justify-between gap-4 max-sm:flex-col max-sm:items-stretch">
                    <ToggleGroup
                        aria-label="Filter subjects"
                        value={[activeFilter]}
                        onValueChange={(value) => {
                            if (value[0]) setActiveFilter(value[0]);
                        }}
                        className="flex-wrap gap-2"
                    >
                        <ToggleGroupItem
                            value="all"
                            className="rounded-full px-3.5 font-normal text-muted-foreground aria-pressed:bg-secondary aria-pressed:font-semibold aria-pressed:text-primary"
                        >
                            All subjects
                        </ToggleGroupItem>
                        <ToggleGroupItem
                            value="attention"
                            className="rounded-full px-3.5 font-normal text-muted-foreground aria-pressed:bg-secondary aria-pressed:font-semibold aria-pressed:text-primary"
                        >
                            Needs attention
                            {needsAttentionCount > 0 && (
                                <Badge variant="destructive">{needsAttentionCount}</Badge>
                            )}
                        </ToggleGroupItem>
                    </ToggleGroup>
                    <InputGroup className="w-60 max-sm:w-full">
                        <InputGroupAddon>
                            <SearchIcon aria-hidden="true" />
                        </InputGroupAddon>
                        <InputGroupInput
                            type="search"
                            placeholder="Search subjects..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            aria-label="Search subjects"
                        />
                    </InputGroup>
                </div>

                <Table className="@max-2xl:block">
                    <TableHeader className="@max-2xl:sr-only">
                        <TableRow className="hover:bg-transparent">
                            {[
                                "Subject / Professor",
                                "Official grade",
                                "Expected grade",
                                "Status",
                            ].map((label) => (
                                <TableHead
                                    key={label}
                                    className="type-small tracking-wide text-muted-foreground uppercase"
                                >
                                    {label}
                                </TableHead>
                            ))}
                            <TableHead aria-label="Open subject" />
                        </TableRow>
                    </TableHeader>
                    <TableBody className="@max-2xl:[&_tr:last-child]:border @max-2xl:flex @max-2xl:flex-col @max-2xl:gap-3">
                        {visibleSubjects.map((row) => {
                            const detailPath = `/student/subject/${row.enrolmentId}`;
                            const isReleased = row.stage === "review" || row.stage === "final";
                            return (
                                // The row is clickable with a mouse; the links
                                // inside are what keyboards and screen readers use.
                                <TableRow
                                    key={row.enrolmentId}
                                    onClick={() => navigate(detailPath)}
                                    className="cursor-pointer hover:bg-background @max-2xl:grid @max-2xl:grid-cols-3 @max-2xl:gap-x-4 @max-2xl:gap-y-3 @max-2xl:rounded-xl @max-2xl:border @max-2xl:p-4"
                                >
                                    <TableCell className="py-4.5 @max-2xl:col-span-2 @max-2xl:p-0 @max-2xl:whitespace-normal">
                                        <Link
                                            className="flex min-w-55 items-center gap-3.5 text-inherit no-underline hover:text-primary @max-2xl:min-w-0"
                                            to={detailPath}
                                            onClick={(event) => event.stopPropagation()}
                                        >
                                            <span
                                                className="w-1 shrink-0 self-stretch rounded-full bg-(--subject-color)"
                                                style={{
                                                    "--subject-color": getSubjectColor(
                                                        subjects.indexOf(row),
                                                    ),
                                                }}
                                                aria-hidden="true"
                                            />
                                            <span className="flex flex-col whitespace-normal">
                                                <span className="type-small font-semibold tracking-wide text-primary">
                                                    {row.subjectCode}
                                                </span>
                                                <span className="type-body font-semibold">
                                                    {row.subjectName}
                                                </span>
                                                <span className="type-small text-muted-foreground">
                                                    {row.professor}
                                                </span>
                                                {row.professorVerified === false && (
                                                    <span className="mt-1">
                                                        <NotVerifiedBadge />
                                                    </span>
                                                )}
                                                {row.isOwnSubject && (
                                                    <Badge variant="outline" className="mt-1">
                                                        Your own subject
                                                    </Badge>
                                                )}
                                            </span>
                                        </Link>
                                    </TableCell>
                                    <TableCell className="py-4.5 @max-2xl:order-1 @max-2xl:p-0 @max-2xl:whitespace-normal">
                                        <span className="block type-small tracking-wide text-muted-foreground uppercase @2xl:hidden">
                                            Official
                                        </span>
                                        <span className="block type-card-title text-foreground">
                                            {formatGrade(row.officialGrade, { decimals: 1 })}
                                            {row.officialScale && (
                                                <span className="ml-2 type-small text-muted-foreground">
                                                    ({row.officialScale})
                                                </span>
                                            )}
                                        </span>
                                        <span className="block type-small text-muted-foreground">
                                            {describeOfficialGrade(row)}
                                        </span>
                                    </TableCell>
                                    <TableCell className="py-4.5 @max-2xl:order-1 @max-2xl:col-span-2 @max-2xl:p-0 @max-2xl:whitespace-normal">
                                        <span className="block type-small tracking-wide text-muted-foreground uppercase @2xl:hidden">
                                            Expected
                                        </span>
                                        {/* Expected grades use the self-reported color. */}
                                        <span className="block type-card-title text-self-reported-foreground">
                                            {formatGrade(row.expectedGrade, { decimals: 1 })}
                                            {row.expectedScale && (
                                                <span className="ml-2 type-small text-muted-foreground">
                                                    ({row.expectedScale})
                                                </span>
                                            )}
                                        </span>
                                        <span className="block type-small text-muted-foreground">
                                            {isReleased
                                                ? "Replaced by your final grade"
                                                : row.ruleProblem
                                                  ? "Can't be worked out"
                                                  : row.expectedGrade === null
                                                    ? "No scores yet"
                                                    : "With your scores"}
                                        </span>
                                    </TableCell>
                                    <TableCell className="py-4.5 @max-2xl:order-2 @max-2xl:col-span-3 @max-2xl:p-0 @max-2xl:whitespace-normal">
                                        {row.ruleProblem ? (
                                            <DotBadge tone="warning">{RULE_PROBLEM_SHORT}</DotBadge>
                                        ) : (
                                            <GradeStatusBadge
                                                status={{
                                                    key: row.status,
                                                    label: row.statusLabel,
                                                }}
                                            />
                                        )}
                                    </TableCell>
                                    <TableCell className="py-4.5 text-right @max-2xl:self-center @max-2xl:p-0 @max-2xl:whitespace-normal">
                                        <Link
                                            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground no-underline hover:text-primary focus-visible:text-primary tap:size-11"
                                            to={detailPath}
                                            onClick={(event) => event.stopPropagation()}
                                            aria-label={`Open ${row.subjectCode}`}
                                        >
                                            <ChevronRightIcon
                                                aria-hidden="true"
                                                className="size-5"
                                            />
                                        </Link>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                        {isLoading &&
                            [1, 2, 3].map((row) => (
                                <TableRow
                                    key={row}
                                    aria-hidden="true"
                                    className="hover:bg-transparent @max-2xl:block @max-2xl:rounded-xl @max-2xl:border @max-2xl:p-4"
                                >
                                    <TableCell
                                        colSpan={5}
                                        className="py-4.5 @max-2xl:block @max-2xl:p-0"
                                    >
                                        <div className="flex items-center gap-3.5">
                                            <Skeleton className="h-12 w-1 shrink-0" />
                                            <div className="flex flex-1 flex-col gap-2">
                                                <Skeleton className="h-4 w-1/3" />
                                                <Skeleton className="h-4 w-1/2" />
                                            </div>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                        {!isLoading && visibleSubjects.length === 0 && (
                            <TableRow className="hover:bg-transparent @max-2xl:block">
                                <TableCell
                                    colSpan={5}
                                    className="@max-2xl:block @max-2xl:p-0 @max-2xl:whitespace-normal"
                                >
                                    <SubjectsEmptyState
                                        hasSubjects={subjects.length > 0}
                                        semesterLabel={semesterLabel}
                                        query={query}
                                        filter={activeFilter}
                                        canAdd={canAdd}
                                        onAdd={openFormWithFocus}
                                        onClearSearch={() => setSearch("")}
                                        onShowAll={() => setActiveFilter("all")}
                                    />
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>

                <div className="flex items-start gap-6 border-t border-border pt-5 type-small text-muted-foreground max-sm:flex-col max-sm:gap-1">
                    <span className="min-w-0 flex-1">
                        Official grades are posted by your professors. Expected grades fill the gaps
                        with your own scores.
                    </span>
                    <span className="shrink-0 whitespace-nowrap max-sm:whitespace-normal">
                        Passing grade: {PASSING_GRADE}%
                    </span>
                </div>
            </CardContent>
        </Card>
    );
}
