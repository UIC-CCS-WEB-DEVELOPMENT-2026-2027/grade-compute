// Grade computation rules, through the API (spec/api.md §5.5). Each rule
// comes in the shape frontend/src/lib/ reads (ruleName, tags, schools,
// criteria, effectiveMultipliers), with isTemplate, canEdit, updatedAt,
// copiedFromRuleId and its usage (the user's classes that use it).
import { api, notifyDataChanged } from "@/services/api";

// GET /api/rules: the rules the student can use: their own, the templates
// and their classes' rules.
export async function fetchRules({ signal } = {}) {
    const response = await api.get("/rules", { signal });
    return response.data.data;
}

// POST /api/rules: a new rule owned by the student. fields: ruleName, tags,
// schools, criteria, effectiveMultipliers. Returns the rule.
export async function createRule(fields) {
    const response = await api.post("/rules", fields);
    notifyDataChanged();
    return response.data.data;
}

// PUT /api/rules/{id}: the student's own rule, with the updatedAt it was
// loaded with. 409 (with the current rule) when it changed since.
export async function updateRule(id, fields, updatedAt) {
    const response = await api.put(`/rules/${id}`, { ...fields, updatedAt });
    notifyDataChanged();
    return response.data.data;
}

// POST /api/rules/{id}/duplicate: a copy owned by the student, named by the
// API ("<name> (Copy)"). Returns the copy.
export async function duplicateRule(id) {
    const response = await api.post(`/rules/${id}/duplicate`);
    notifyDataChanged();
    return response.data.data;
}

// DELETE /api/rules/{id}. A rule in use needs replacementRuleId; its classes
// move to that rule.
export async function deleteRule(id, replacementRuleId = null) {
    await api.delete(`/rules/${id}`, {
        data: replacementRuleId === null ? {} : { replacementRuleId },
    });
    notifyDataChanged();
}
