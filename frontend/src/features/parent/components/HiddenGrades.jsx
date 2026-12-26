// In place of a linked student's subjects while their account is deactivated
// (spec/roles/parent.md §4, T-JM-161), in the API's own words. The link stays.
import { EmptyState } from "@/components/EmptyState";
import { describeApiError } from "@/services/apiErrors";

// error: the refused read (portal.js isGradesHidden).
export function HiddenGrades({ error }) {
    return <EmptyState title="No grades to show" description={describeApiError(error).message} />;
}
