// Grade computation rules collection.
// Cards open the view/edit page (RuleDetailPage.jsx).
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SearchIcon } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { PageShell } from "@/components/layout/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { RuleFileButton } from "@/features/grade-rules/components/RuleFileButton";
import { RuleCard } from "@/features/grade-rules/components/RuleCard";
import { DeleteRuleDialog } from "@/features/grade-rules/components/DeleteRuleDialog";
import { LoadError } from "@/components/LoadError";
import { SegmentedToggle } from "@/components/SegmentedToggle";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { getRuleUsage, searchRules } from "@/lib/rules";
import { useApiAction } from "@/hooks/useApiAction";
import { useApiData } from "@/hooks/useApiData";
import { fetchEnrolments } from "@/services/enrolments";
import { useRulesPath } from "@/features/grade-rules/hooks/useRulesPath";
import { duplicateRule, fetchRules } from "@/services/rules";
import { cn } from "@/lib/utils";

const THUMBNAIL_KEY = "compugrade_rule_thumbnail";
const THUMBNAILS = [
    { value: "bar", label: "Bar" },
    { value: "pie", label: "Pie" },
    { value: "table", label: "Table" },
];

// The thumbnail choice is a per-browser convenience, so it lives in its own
// localStorage key, not in the shared database.
function readThumbnail() {
    try {
        const saved = localStorage.getItem(THUMBNAIL_KEY);
        return THUMBNAILS.some((option) => option.value === saved) ? saved : "bar";
    } catch {
        return "bar";
    }
}

function writeThumbnail(value) {
    try {
        localStorage.setItem(THUMBNAIL_KEY, value);
    } catch {
        // Storage unavailable: the choice just won't be remembered.
    }
}

export function GradeRules() {
    const navigate = useNavigate();
    const rulesRead = useApiData(["rules"], (signal) => fetchRules({ signal }));
    // For the delete dialog: the tasks a replacement rule wouldn't count.
    const rulesPath = useRulesPath();
    // A student's subjects, for what a deleted rule's replacement changes; a
    // professor's classes come with each rule's usage (T-JM-70).
    const isStudent = rulesPath === "/student/rules";
    const { data: enrolments } = useApiData(
        isStudent ? ["enrolments", "current"] : null,
        (signal) => fetchEnrolments({}, { signal }),
    );
    const duplication = useApiAction(duplicateRule);
    const [query, setQuery] = useState("");
    const [thumbnail, setThumbnail] = useState(readThumbnail);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [message, setMessage] = useState("");

    const rules = rulesRead.data ?? [];
    const visibleRules = searchRules(rules, query);

    function chooseThumbnail(value) {
        setThumbnail(value);
        writeThumbnail(value);
    }

    async function handleDuplicate(ruleId) {
        setMessage("");
        const result = await duplication.run(ruleId);
        if (result.ok) navigate(`${rulesPath}/${result.data.id}`);
        else if (result.error) setMessage(result.error.message);
    }

    function handleDeleted() {
        setMessage(`Deleted ${deleteTarget?.ruleName}.`);
        setDeleteTarget(null);
    }

    return (
        // The Grade Rules pages have no footer.
        <PageShell showFooter={false}>
            <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="m-0 type-page-title text-foreground">Grade computation rules</h1>
                    <p className="m-0 mt-1 type-body text-muted-foreground">
                        How each part of your work adds up to your grade.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2.5 max-sm:w-full max-sm:flex-col">
                    {!isStudent && <RuleFileButton rules={rules} />}
                    <Link className={cn(buttonVariants(), "no-underline")} to={`${rulesPath}/new`}>
                        + New rule
                    </Link>
                </div>
            </header>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <InputGroup className="max-w-105 min-w-0 flex-1 basis-65 bg-card">
                    <InputGroupAddon>
                        <SearchIcon aria-hidden="true" />
                    </InputGroupAddon>
                    <InputGroupInput
                        type="search"
                        placeholder="Search by name, tag, or school"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        aria-label="Search grade computation rules"
                    />
                </InputGroup>
                <div className="flex items-center gap-2.5">
                    <span className="type-small text-muted-foreground" aria-hidden="true">
                        Preview
                    </span>
                    <SegmentedToggle
                        label="Card preview"
                        value={thumbnail}
                        onChange={chooseThumbnail}
                        options={THUMBNAILS}
                        size="sm"
                    />
                </div>
            </div>

            <p className="m-0 my-3 min-h-5 type-small text-muted-foreground" role="status">
                {duplication.pending ? "Duplicating…" : message}
            </p>
            <ServerStartingNotice
                show={rulesRead.isSlow || duplication.isSlow}
                className="m-0 empty:hidden"
            />

            <aside className="mt-3.5 mb-5 rounded-lg border border-primary/20 bg-secondary px-4 py-3 type-small text-muted-foreground">
                <strong className="text-foreground">Before deleting a rule:</strong> If subjects use
                the rule, choose a replacement rule for them. Template rules can&apos;t be deleted,
                but you can duplicate them.
            </aside>

            {rulesRead.isLoading ? (
                <div className="@container" aria-busy="true">
                    <span role="status" className="sr-only">
                        Loading your rules…
                    </span>
                    <div className="grid gap-5 @xl:grid-cols-2 @4xl:grid-cols-3">
                        {[1, 2, 3].map((item) => (
                            <Skeleton key={item} className="h-80 rounded-xl" />
                        ))}
                    </div>
                </div>
            ) : rulesRead.error && !rulesRead.data ? (
                <LoadError what="Your rules" error={rulesRead.error} onRetry={rulesRead.reload} />
            ) : visibleRules.length > 0 ? (
                // Columns follow the space next to the sidebar.
                <div className="@container">
                    <div className="grid gap-5 @xl:grid-cols-2 @4xl:grid-cols-3">
                        {visibleRules.map((rule) => (
                            <RuleCard
                                key={rule.id}
                                rule={rule}
                                thumbnail={thumbnail}
                                subjectCount={getRuleUsage(rule).classes.length}
                                onDuplicate={() => handleDuplicate(rule.id)}
                                duplicating={duplication.pending}
                                onDelete={
                                    rule.canEdit
                                        ? () => {
                                              setMessage("");
                                              setDeleteTarget(rule);
                                          }
                                        : undefined
                                }
                            />
                        ))}
                    </div>
                </div>
            ) : rules.length === 0 ? (
                <EmptyState
                    className="bg-card"
                    title="No rules yet"
                    description="A rule says how each part of your work adds up to your grade."
                    actions={
                        <Link
                            className={cn(buttonVariants(), "no-underline")}
                            to={`${rulesPath}/new`}
                        >
                            New rule
                        </Link>
                    }
                />
            ) : (
                <Empty className="rounded-xl border border-dashed border-border bg-card type-body text-muted-foreground">
                    {`No rules match "${query.trim()}". Try a rule name, a tag like Undergraduate, or a school.`}
                </Empty>
            )}

            {deleteTarget && (
                <DeleteRuleDialog
                    rule={deleteTarget}
                    rules={rules}
                    enrolments={enrolments}
                    onClose={() => setDeleteTarget(null)}
                    onDeleted={handleDeleted}
                />
            )}
        </PageShell>
    );
}
