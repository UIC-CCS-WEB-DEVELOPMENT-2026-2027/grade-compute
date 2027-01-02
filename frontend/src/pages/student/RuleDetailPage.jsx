// View/edit page for one grade computation rule, and the "New rule" page.
// Routes: /student/rules/new and /student/rules/:ruleId, and the same under
// /professor/rules for a professor (T-JM-70).
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { XIcon } from "lucide-react";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { PageShell } from "@/components/layout/PageShell";
import { PillEditor } from "@/features/grade-rules/components/PillEditor";
import { RuleFileNote } from "@/features/grade-rules/components/RuleFileNote";
import { RuleFormula } from "@/features/grade-rules/components/RuleFormula";
import { RulePieChart } from "@/features/grade-rules/components/RulePieChart";
import { RuleHierarchyTable } from "@/features/grade-rules/components/RuleHierarchyTable";
import { RuleSettingsEditor } from "@/features/grade-rules/components/RuleSettingsEditor";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardFooter } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Field,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSet,
    FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { DeleteRuleButton } from "@/features/grade-rules/components/DeleteRuleButton";
import { DeleteRuleDialog } from "@/features/grade-rules/components/DeleteRuleDialog";
import { RuleDialog } from "@/features/grade-rules/components/RuleDialog";
import { RuleSubjectList } from "@/features/grade-rules/components/RuleSubjectList";
import { RuleWarning } from "@/features/grade-rules/components/RuleWarning";
import { LoadError } from "@/components/LoadError";
import { SegmentedToggle } from "@/components/SegmentedToggle";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { DEFAULT_TAGS } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { useApiData } from "@/hooks/useApiData";
import { useRuleEditor } from "@/features/grade-rules/hooks/useRuleEditor";
import { fetchEnrolments } from "@/services/enrolments";
import { useRulesPath } from "@/features/grade-rules/hooks/useRulesPath";
import { getHeldImport } from "@/features/professor/import/lib/pendingImport";
import { fetchRules } from "@/services/rules";

// The page's three sections (Details, Criteria, Breakdown) inside one card.
const SECTION = "flex flex-col gap-5 px-(--card-spacing) py-6";
const SECTION_TITLE = "m-0 type-section-title text-foreground";

// A saved value shown while not editing.
const READONLY_VALUE =
    "flex min-h-control items-center rounded-lg border border-border bg-muted px-4 py-2 type-small text-foreground";

const BREAKDOWN_VIEWS = [
    { value: "pie", label: "Pie chart" },
    { value: "table", label: "Table" },
];

// The rule comes from GET /api/rules (with its usage and whether the student
// may change it), and the student's current subjects from GET
// /api/enrolments, for the tasks a change would stop counting. The editor
// starts once they have loaded, and again when the URL changes to another
// rule, so its state always starts from that rule.
export function RuleDetailPage({ isNew = false }) {
    const { ruleId } = useParams();
    const location = useLocation();
    const rulesRead = useApiData(["rules"], (signal) => fetchRules({ signal }));
    const rulesPath = useRulesPath();
    const isStudent = rulesPath === "/student/rules";
    const { data: enrolments } = useApiData(
        isStudent ? ["enrolments", "current"] : null,
        (signal) => fetchEnrolments({}, { signal }),
    );
    const rules = rulesRead.data;

    if (rulesRead.isLoading) {
        return (
            <PageShell showFooter={false}>
                <div className="flex flex-col gap-7" aria-busy="true">
                    <span role="status" className="sr-only">
                        Loading the rule…
                    </span>
                    <Skeleton className="h-control w-28" />
                    <Skeleton className="h-10 w-full max-w-md" />
                    <ServerStartingNotice show={rulesRead.isSlow} className="m-0" />
                    <Skeleton className="h-96 w-full rounded-xl" />
                </div>
            </PageShell>
        );
    }
    if (rulesRead.error && !rules) {
        return (
            <PageShell showFooter={false}>
                <LoadError what="This rule" error={rulesRead.error} onRetry={rulesRead.reload} />
            </PageShell>
        );
    }

    const rule = isNew ? null : rules.find((item) => String(item.id) === ruleId);
    if (!isNew && !rule) {
        return (
            <PageShell showFooter={false}>
                <EmptyState
                    className="bg-card"
                    title={
                        <h1 className="m-0 type-page-title text-foreground">
                            This rule isn&apos;t available
                        </h1>
                    }
                    description="It may have been deleted."
                    actions={
                        <Link className={cn(buttonVariants(), "no-underline")} to={rulesPath}>
                            All rules
                        </Link>
                    }
                />
            </PageShell>
        );
    }

    return (
        <RuleDetail
            key={isNew ? "new" : ruleId}
            rule={rule}
            rules={rules}
            enrolments={enrolments}
            start={isNew ? location.state?.start : null}
            held={getHeldImport(location.state?.importId)}
        />
    );
}

// start: a new rule worked out from a class record file (startFromFile), or nothing.
// held: the import it is made for (T-JM-226), which saving or leaving goes back to.
function RuleDetail({ rule: loadedRule, rules, enrolments, start, held }) {
    const rulesPath = useRulesPath();
    const isProfessor = rulesPath === "/professor/rules";
    const navigateTo = useNavigate();
    const {
        navigate,
        isNew,
        rule,
        canEdit,
        details,
        setDetails,
        tree,
        schoolInput,
        setSchoolInput,
        view,
        setView,
        errors,
        status,
        setStatus,
        isEditing,
        setIsEditing,
        pendingImpact,
        setPendingImpact,
        showDelete,
        setShowDelete,
        hasEdits,
        isDirty,
        usage,
        saving,
        savingSlow,
        validate,
        applyUpdate,
        handleSave,
        handleSaveAsNew,
        handleDuplicate,
        handleDiscard,
        cancelEditing,
        toggleTag,
        addSchool,
        removeSchool,
        handleTreeChange,
        setSetting,
        subjectCount,
    } = useRuleEditor({
        rule: loadedRule,
        rules,
        enrolments,
        start,
        onCreated:
            held &&
            (({ id, ruleName }) =>
                navigateTo(held.path, {
                    replace: true,
                    state: { importId: held.id, rule: { id, ruleName } },
                })),
    });

    // A rule a finalized class uses can only be duplicated (T-JM-120).
    const isLocked = canEdit && Boolean(rule?.isLocked);
    const canChange = canEdit && !isLocked;

    return (
        // The Grade Rules pages have no footer.
        <PageShell showFooter={false}>
            <div className="flex flex-col gap-7">
                <div>
                    {held ? (
                        <BackLink to={held.path} state={{ importId: held.id }}>
                            Back to the import
                        </BackLink>
                    ) : (
                        <BackLink to={rulesPath}>All rules</BackLink>
                    )}
                </div>

                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="m-0 type-page-title text-foreground">
                            {isNew ? "New rule" : rule.ruleName}
                        </h1>
                        <p className="m-0 mt-1.5 type-body text-muted-foreground">
                            {isNew
                                ? held
                                    ? `Check the rule, then create it to go on with your import into ${held.className}.`
                                    : "Split the grade into criteria, then save the rule to use it for your subjects."
                                : subjectCount === 0
                                  ? "Not used by any subject yet."
                                  : `Used by ${usage.classes.map((item) => item.subjectCode).join(", ")}.`}
                        </p>
                    </div>
                    {!isNew && (
                        <div className="flex flex-wrap gap-2">
                            {!canChange ? null : isEditing ? (
                                <Button variant="outline" onClick={cancelEditing}>
                                    Cancel editing
                                </Button>
                            ) : (
                                <Button
                                    onClick={() => {
                                        setStatus("");
                                        setIsEditing(true);
                                    }}
                                >
                                    Edit
                                </Button>
                            )}
                            <Button variant="outline" onClick={handleDuplicate} disabled={saving}>
                                Duplicate
                            </Button>
                            {canChange && <DeleteRuleButton onClick={() => setShowDelete(true)} />}
                        </div>
                    )}
                </header>
                {!canChange && (
                    <p className="m-0 rounded-lg border border-primary/20 bg-secondary px-4 py-3 type-small text-foreground">
                        {isLocked
                            ? "A finalized class uses this rule. Duplicate it to make changes."
                            : rule.isTemplate
                              ? "A template rule. Duplicate it to make your own version."
                              : "Your professor's rule. Duplicate it to make your own version."}
                    </p>
                )}
                {start && <RuleFileNote lines={start.lines} isSure={start.isSure} />}
                <ServerStartingNotice show={savingSlow} className="m-0 empty:hidden" />
                {status && !hasEdits && (
                    <Alert
                        role="status"
                        className="border-primary/20 bg-secondary px-4 py-3 text-primary"
                    >
                        {status}
                    </Alert>
                )}

                <Card className="gap-0 py-0">
                    <section className={SECTION} aria-labelledby="rule-details-title">
                        <h2 id="rule-details-title" className={SECTION_TITLE}>
                            Details
                        </h2>
                        {/* Columns follow the width of the page content. */}
                        <div className="@container">
                            <FieldGroup className="grid items-start gap-x-7 gap-y-5 @xl:grid-cols-2 @3xl:grid-cols-3">
                                <Field data-invalid={Boolean(errors.ruleName)} className="gap-1.5">
                                    <FieldLabel
                                        htmlFor={isEditing ? "rule-name" : undefined}
                                        className="font-normal text-muted-foreground"
                                    >
                                        Rule name
                                    </FieldLabel>
                                    {isEditing ? (
                                        <Input
                                            id="rule-name"
                                            className="bg-card"
                                            value={details.ruleName}
                                            onChange={(event) =>
                                                setDetails((current) => ({
                                                    ...current,
                                                    ruleName: event.target.value,
                                                }))
                                            }
                                            placeholder="e.g. Standard IT Rule (70/30)"
                                            aria-invalid={Boolean(errors.ruleName)}
                                            aria-describedby={
                                                errors.ruleName ? "rule-name-error" : undefined
                                            }
                                        />
                                    ) : (
                                        <span className={READONLY_VALUE}>{details.ruleName}</span>
                                    )}
                                    {errors.ruleName && (
                                        <small
                                            id="rule-name-error"
                                            className="type-small text-destructive"
                                        >
                                            {errors.ruleName}
                                        </small>
                                    )}
                                </Field>

                                <FieldSet className="m-0 min-w-0 gap-1.5 border-0 p-0">
                                    <FieldLegend
                                        variant="label"
                                        className="p-0 font-normal text-muted-foreground"
                                    >
                                        Tags
                                    </FieldLegend>
                                    <div className="flex flex-wrap gap-2">
                                        {isEditing ? (
                                            DEFAULT_TAGS.map((tag) => (
                                                <label
                                                    key={tag}
                                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-solid border-border px-3 py-1.5 type-small text-foreground has-data-checked:border-primary has-data-checked:bg-secondary has-data-checked:text-primary tap:min-h-11"
                                                >
                                                    <Checkbox
                                                        checked={details.tags.includes(tag)}
                                                        onCheckedChange={() => toggleTag(tag)}
                                                    />
                                                    {tag}
                                                </label>
                                            ))
                                        ) : details.tags.length > 0 ? (
                                            details.tags.map((tag) => (
                                                <Badge
                                                    key={tag}
                                                    variant="secondary"
                                                    className="h-auto px-3 py-1.5 type-small"
                                                >
                                                    {tag}
                                                </Badge>
                                            ))
                                        ) : (
                                            <span className={cn(READONLY_VALUE, "w-full")}>
                                                No tags
                                            </span>
                                        )}
                                    </div>
                                </FieldSet>

                                <Field data-invalid={Boolean(errors.schools)} className="gap-1.5">
                                    {isEditing ? (
                                        <FieldLabel
                                            htmlFor="rule-school-input"
                                            className="font-normal text-muted-foreground"
                                        >
                                            Schools that use this rule
                                        </FieldLabel>
                                    ) : (
                                        <FieldTitle className="font-normal text-muted-foreground">
                                            Schools that use this rule
                                        </FieldTitle>
                                    )}
                                    {details.schools.length > 0 && (
                                        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                                            {details.schools.map((school) => (
                                                <li key={school} className="max-w-full">
                                                    <Badge
                                                        variant="outline"
                                                        className={cn(
                                                            "h-auto max-w-full gap-1 overflow-visible py-1 pl-2.5 type-small font-normal whitespace-normal text-foreground",
                                                            isEditing ? "pr-0.5" : "pr-2.5",
                                                        )}
                                                    >
                                                        {school}
                                                        {isEditing && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon-xs"
                                                                className="relative rounded-full text-muted-foreground tap:after:absolute tap:after:-inset-2.75"
                                                                onClick={() => removeSchool(school)}
                                                                aria-label={`Remove ${school}`}
                                                            >
                                                                <XIcon aria-hidden="true" />
                                                            </Button>
                                                        )}
                                                    </Badge>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                    {isEditing ? (
                                        <div className="flex gap-2">
                                            <Input
                                                id="rule-school-input"
                                                className="min-w-0 flex-1 bg-card"
                                                value={schoolInput}
                                                onChange={(event) =>
                                                    setSchoolInput(event.target.value)
                                                }
                                                onKeyDown={(event) => {
                                                    if (event.key === "Enter") {
                                                        event.preventDefault();
                                                        addSchool();
                                                    }
                                                }}
                                                placeholder="School name"
                                                aria-invalid={Boolean(errors.schools)}
                                                aria-describedby={
                                                    errors.schools
                                                        ? "rule-schools-error"
                                                        : undefined
                                                }
                                            />
                                            <Button
                                                variant="outline"
                                                className="shrink-0 bg-card"
                                                onClick={addSchool}
                                            >
                                                Add school
                                            </Button>
                                        </div>
                                    ) : (
                                        details.schools.length === 0 && (
                                            <span className={READONLY_VALUE}>
                                                No schools listed
                                            </span>
                                        )
                                    )}
                                    {errors.schools && (
                                        <small
                                            id="rule-schools-error"
                                            className="type-small text-destructive"
                                        >
                                            {errors.schools}
                                        </small>
                                    )}
                                </Field>
                            </FieldGroup>
                        </div>
                    </section>

                    <Separator />
                    <section className={SECTION} aria-labelledby="rule-criteria-title">
                        <h2 id="rule-criteria-title" className={SECTION_TITLE}>
                            Criteria
                        </h2>
                        {isEditing ? (
                            <PillEditor
                                tree={tree}
                                onChange={handleTreeChange}
                                structureLocked={false}
                                shortened={start?.shortened}
                            />
                        ) : (
                            <RuleHierarchyTable tree={tree} />
                        )}
                        {errors.tree && (
                            <p className="m-0 type-small text-destructive" role="alert">
                                {errors.tree}
                            </p>
                        )}
                        <RuleFormula tree={tree} />
                    </section>

                    <Separator />
                    <section className={SECTION} aria-labelledby="rule-settings-title">
                        <div className="flex flex-col gap-1.5">
                            <h2 id="rule-settings-title" className={SECTION_TITLE}>
                                Grading settings
                            </h2>
                            <p className="m-0 type-small text-muted-foreground">
                                How scores become grades, for your school level. The defaults keep
                                the plain mean of each criterion's tasks.
                            </p>
                        </div>
                        <RuleSettingsEditor
                            settings={details.settings}
                            isEditing={isEditing}
                            onChange={setSetting}
                            errors={errors}
                            disabled={saving}
                            notInFile={start?.notInFile}
                        />
                    </section>

                    <Separator />
                    <section className={SECTION} aria-labelledby="rule-breakdown-title">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 id="rule-breakdown-title" className={SECTION_TITLE}>
                                Breakdown
                            </h2>
                            <SegmentedToggle
                                label="Breakdown view"
                                value={view}
                                onChange={setView}
                                options={BREAKDOWN_VIEWS}
                                size="sm"
                                className="bg-background"
                            />
                        </div>
                        {view === "pie" ? (
                            <RulePieChart tree={tree} size={240} showLegend />
                        ) : (
                            <RuleHierarchyTable tree={tree} />
                        )}
                    </section>

                    {hasEdits && (
                        <CardFooter className="flex-wrap justify-between gap-3 py-3.5">
                            <p className="m-0 type-small text-muted-foreground" role="status">
                                {status || (!isNew ? "You have unsaved changes." : "")}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {!isNew && (
                                    <Button variant="outline" onClick={handleDiscard}>
                                        Discard changes
                                    </Button>
                                )}
                                {!isNew && (
                                    <Button
                                        variant="outline"
                                        disabled={saving}
                                        onClick={() => validate() && handleSaveAsNew()}
                                    >
                                        Save as new rule
                                    </Button>
                                )}
                                <Button onClick={handleSave} disabled={!isDirty || saving}>
                                    {saving && (
                                        <Spinner data-icon="inline-start" aria-hidden="true" />
                                    )}
                                    {saving ? "Saving…" : isNew ? "Create rule" : "Save changes"}
                                </Button>
                            </div>
                        </CardFooter>
                    )}
                </Card>
            </div>

            {pendingImpact && (
                <RuleDialog
                    eyebrow={pendingImpact.classes.length > 0 ? "Rule update" : "Copied rule"}
                    title={
                        pendingImpact.classes.length > 0
                            ? `Update this rule for every ${isProfessor ? "class" : "subject"}?`
                            : "Save changes to this copy?"
                    }
                    onClose={() => setPendingImpact(null)}
                    actions={
                        pendingImpact.classes.length > 0 ? (
                            <>
                                <Button
                                    variant="outline"
                                    disabled={saving}
                                    onClick={handleSaveAsNew}
                                >
                                    Save as new rule
                                </Button>
                                <Button
                                    className="hover:shadow-card"
                                    disabled={saving}
                                    onClick={applyUpdate}
                                >
                                    Update anyway
                                </Button>
                            </>
                        ) : (
                            <Button
                                className="hover:shadow-card"
                                disabled={saving}
                                onClick={applyUpdate}
                            >
                                Save changes
                            </Button>
                        )
                    }
                >
                    {pendingImpact.classes.length > 0 ? (
                        <>
                            <p className="m-0 type-small text-muted-foreground">
                                {isProfessor
                                    ? `This rule is used by ${pendingImpact.classes.length} of your classes. Updating it recalculates their students' grades using the new rule:`
                                    : `This rule is used by ${pendingImpact.classes.length} subject${pendingImpact.classes.length === 1 ? "" : "s"}. Updating it recalculates their grades using the new rule:`}
                            </p>
                            <RuleSubjectList
                                classes={pendingImpact.classes}
                                showStudents={isProfessor}
                            />
                        </>
                    ) : (
                        <p className="m-0 type-small text-muted-foreground">
                            Saving updates this copy only. The original rule will stay unchanged.
                        </p>
                    )}
                    {pendingImpact.lostTaskCount > 0 && (
                        <RuleWarning>
                            {pendingImpact.lostTaskCount} recorded task
                            {pendingImpact.lostTaskCount === 1 ? "" : "s"} in{" "}
                            {pendingImpact.lostTasks.map((item) => item.name).join(", ")} will stop
                            counting, because{" "}
                            {pendingImpact.lostTasks.length === 1
                                ? "that criterion was"
                                : "those criteria were"}{" "}
                            removed. The tasks stay saved.
                        </RuleWarning>
                    )}
                    {pendingImpact.classes.length > 0 && (
                        <p className="m-0 type-small text-muted-foreground">
                            To keep these subjects unchanged, save your edits as a new rule instead.
                        </p>
                    )}
                </RuleDialog>
            )}

            {showDelete && (
                <DeleteRuleDialog
                    rule={rule}
                    rules={rules}
                    enrolments={enrolments}
                    onClose={() => setShowDelete(false)}
                    onDeleted={() => {
                        setShowDelete(false);
                        navigate(rulesPath);
                    }}
                />
            )}
        </PageShell>
    );
}
