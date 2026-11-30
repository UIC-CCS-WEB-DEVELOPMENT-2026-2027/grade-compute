// Grade computation rules, through the API (spec/api.md §5.5). Each rule
// comes in the shape frontend/src/lib/ reads (ruleName, tags, schools,
// criteria, effectiveMultipliers), with isTemplate, canEdit and its usage.
import { api } from "@/services/api";

// GET /api/rules: the rules the student can use: their own, the templates
// and their classes' rules.
export async function fetchRules({ signal } = {}) {
    const response = await api.get("/rules", { signal });
    return response.data.data;
}
