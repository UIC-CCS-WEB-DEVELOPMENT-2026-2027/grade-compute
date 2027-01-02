// The rule editor's state and actions (/student/rules/new and
// /student/rules/:ruleId): the details and criteria being edited, the
// saved copy to compare with, validation, saving through the API (with the
// impact dialog for rules that subjects use, or for copies), save as new,
// duplicate, discard, and the tag and school edits.
//
// rule: the rule from GET /api/rules, or null for a new rule. start: what a new
// rule from a file starts from (startFromFile), or nothing. rules: every
// rule the student can use (names must not repeat). enrolments: the
// student's current subjects, for the tasks a change would stop counting.
// onCreated(rule): where a new rule goes once it is saved, instead of its page.
// A save sends the updatedAt the rule was loaded with; if someone changed it
// since (409), the editor shows the newer rule instead.
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useRulesPath } from "@/features/grade-rules/hooks/useRulesPath";
import { useApiAction } from "@/hooks/useApiAction";
import {
    buildRuleFields,
    createDefaultTree,
    getCopyName,
    getRuleChangeImpact,
    getRuleUsage,
    isCopiedRule,
    ruleToTree,
} from "@/lib/rules";
import { getRuleSettings } from "@/lib/ruleSettings";
import { createRule, duplicateRule, updateRule } from "@/services/rules";

// The API's field names and the editor's.
const EDITOR_FIELDS = {
    ruleName: "ruleName",
    tags: "tags",
    schools: "schools",
    criteria: "tree",
    effectiveMultipliers: "tree",
};

function detailsOf(rule) {
    return {
        ruleName: rule?.ruleName ?? "",
        tags: rule?.tags ?? [],
        schools: rule?.schools ?? [],
        // Every setting, with today's defaults for what the rule doesn't set (T-JM-63).
        settings: getRuleSettings(rule),
    };
}

// The API's errors under the editor's fields; a setting's stay "settings.<name>".
function toEditorErrors(fieldErrors) {
    const errors = {};
    Object.entries(fieldErrors ?? {}).forEach(([field, message]) => {
        const key = field.startsWith("settings.")
            ? field.split(".").slice(0, 2).join(".")
            : EDITOR_FIELDS[field.split(".")[0]];
        if (key && !errors[key]) errors[key] = message;
    });
    return errors;
}

export function useRuleEditor({ rule, rules, enrolments, start = null, onCreated }) {
    const rulesPath = useRulesPath();
    const navigate = useNavigate();
    const location = useLocation();
    const isNew = rule === null;

    const [details, setDetails] = useState(() => ({
        ...detailsOf(rule),
        ...(start && { settings: start.settings }),
    }));
    const [tree, setTree] = useState(
        () => start?.tree ?? (rule ? ruleToTree(rule) : createDefaultTree()),
    );
    // A rule from a file is already something to save.
    const [saved, setSaved] = useState(() =>
        start ? "" : JSON.stringify({ details: detailsOf(rule), tree }),
    );
    // The updatedAt the next save sends: the rule as this editor last loaded it.
    const [loadedAt, setLoadedAt] = useState(rule?.updatedAt ?? null);
    const [schoolInput, setSchoolInput] = useState("");
    const [view, setView] = useState("pie");
    const [errors, setErrors] = useState({});
    const [status, setStatus] = useState(() => location.state?.notice ?? "");
    const [isEditing, setIsEditing] = useState(isNew);
    const [pendingImpact, setPendingImpact] = useState(null);
    const [showDelete, setShowDelete] = useState(false);
    const save = useApiAction((action) => action());

    useEffect(() => {
        if (location.state?.notice) {
            navigate(location.pathname, { replace: true, state: null });
        }
    }, [location.pathname, location.state, navigate]);

    const hasEdits = JSON.stringify({ details, tree }) !== saved;
    const isDirty = isNew || hasEdits;
    const usage = isNew ? null : getRuleUsage(rule);
    const isCopy = !isNew && isCopiedRule(rule);
    const canEdit = isNew || rule.canEdit !== false;

    // A failed save: the API's messages under the fields, or one message.
    function showFailure(error) {
        if (!error) return;
        const fieldErrors = toEditorErrors(error.fieldErrors);
        if (Object.keys(fieldErrors).length > 0) {
            setErrors(fieldErrors);
            setStatus("Fix the highlighted fields, then save again.");
        } else {
            setStatus(error.message);
        }
    }

    // Checks name, tags, schools, and criteria before any save.
    function validate() {
        const check = buildRuleFields(rules, { ...details, tree }, rule?.id ?? null);
        setErrors(check.errors);
        if (!check.ok) {
            setStatus("Fix the highlighted fields, then save again.");
            return null;
        }
        return check.fields;
    }

    async function saveNewRule(fields, successNotice = "") {
        const result = await save.run(() => createRule(fields));
        if (!result.ok) {
            showFailure(result.error);
            return;
        }
        if (onCreated) {
            onCreated(result.data);
            return;
        }
        navigate(`${rulesPath}/${result.data.id}`, {
            replace: isNew,
            state: successNotice ? { notice: successNotice } : null,
        });
    }

    async function applyUpdate() {
        setPendingImpact(null);
        const fields = validate();
        if (!fields) return;
        const result = await save.run(() => updateRule(rule.id, fields, loadedAt));
        if (result.ok) {
            const savedDetails = detailsOf(result.data);
            setDetails(savedDetails);
            setSaved(JSON.stringify({ details: savedDetails, tree }));
            setLoadedAt(result.data.updatedAt);
            setStatus("Changes saved.");
            setIsEditing(false);
            return;
        }
        if (result.error?.status === 409 && result.error.current) {
            // Someone changed the rule since it was loaded: show theirs.
            const current = result.error.current;
            const currentTree = ruleToTree(current);
            setDetails(detailsOf(current));
            setTree(currentTree);
            setSaved(JSON.stringify({ details: detailsOf(current), tree: currentTree }));
            setLoadedAt(current.updatedAt);
            setErrors({});
            setIsEditing(false);
            setStatus(
                "This rule was changed since you opened it. Here is the newer version; make your changes again.",
            );
            return;
        }
        showFailure(result.error);
    }

    function handleSave() {
        setStatus("");
        const fields = validate();
        if (!fields) return;
        if (isNew) {
            saveNewRule(fields);
            return;
        }
        const impact = getRuleChangeImpact(enrolments, rule, tree);
        if (impact.classes.length > 0 || isCopy) {
            setPendingImpact({ ...impact, isCopy });
            return;
        }
        applyUpdate();
    }

    function handleSaveAsNew() {
        setPendingImpact(null);
        setStatus("");
        const sameName = details.ruleName.trim().toLowerCase() === rule.ruleName.toLowerCase();
        const ruleName = sameName ? getCopyName(rules, rule.ruleName) : details.ruleName;
        const check = buildRuleFields(rules, { ...details, ruleName, tree });
        setErrors(check.errors);
        if (!check.ok) {
            setStatus("Fix the highlighted fields, then save again.");
            return;
        }
        saveNewRule(check.fields, "Your changes were successfully saved as a new rule.");
    }

    async function handleDuplicate() {
        setStatus("");
        const result = await save.run(() => duplicateRule(rule.id));
        if (!result.ok) {
            showFailure(result.error);
            return;
        }
        navigate(`${rulesPath}/${result.data.id}`);
    }

    function handleDiscard() {
        const original = JSON.parse(saved);
        setDetails(original.details);
        setTree(original.tree);
        setErrors({});
        setStatus("Changes discarded.");
        setIsEditing(false);
    }

    function cancelEditing() {
        if (hasEdits) {
            handleDiscard();
            return;
        }
        setStatus("");
        setIsEditing(false);
    }

    function toggleTag(tag) {
        setDetails((current) => ({
            ...current,
            tags: current.tags.includes(tag)
                ? current.tags.filter((item) => item !== tag)
                : [...current.tags, tag],
        }));
    }

    function addSchool() {
        const school = schoolInput.trim();
        if (!school) return;
        setDetails((current) =>
            current.schools.some((item) => item.toLowerCase() === school.toLowerCase())
                ? current
                : { ...current, schools: [...current.schools, school] },
        );
        setSchoolInput("");
    }

    function removeSchool(school) {
        setDetails((current) => ({
            ...current,
            schools: current.schools.filter((item) => item !== school),
        }));
    }

    // One rule setting changed (T-JM-63).
    function setSetting(name, value) {
        setDetails((current) => ({ ...current, settings: { ...current.settings, [name]: value } }));
        setErrors((current) => ({ ...current, [`settings.${name}`]: undefined }));
    }

    function handleTreeChange(nextTree) {
        setTree(nextTree);
        setErrors((current) => ({ ...current, tree: undefined }));
    }

    const subjectCount = usage?.classes.length ?? 0;

    return {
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
        saving: save.pending,
        savingSlow: save.isSlow,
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
    };
}
