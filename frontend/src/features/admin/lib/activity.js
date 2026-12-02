// Parent links and the activity log on the administrator's screens
// (spec/roles/admin.md §8, §9, T-JM-75): how a parent asked, and each logged
// action's name.

// How the parent made the request (spec/roles/parent.md §2).
const METHOD_LABELS = {
    code: "a link code",
    details: "the guardian details",
    name_number: "the student's name and number",
};

// Every action the activity log records, in the order the filter offers them.
export const ACTIONS = [
    { value: "professor.approved", label: "Approved a professor" },
    { value: "professor.rejected", label: "Rejected a professor" },
    { value: "verification_request.link_proposed", label: "Proposed a link" },
    { value: "verification_request.rejected", label: "Rejected a verification request" },
    { value: "parent_link.approved", label: "Approved a parent link" },
    { value: "parent_link.rejected", label: "Rejected a parent link" },
    { value: "parent_link.removed", label: "Removed a parent link" },
    { value: "user.deactivated", label: "Deactivated an account" },
    { value: "user.reactivated", label: "Reactivated an account" },
    { value: "user.temporary_password", label: "Set a temporary password" },
    { value: "user.created", label: "Created an administrator" },
    { value: "subject.updated", label: "Edited a subject" },
];

export function methodLabel(method) {
    return METHOD_LABELS[method] ?? method;
}

export function actionLabel(action) {
    return ACTIONS.find((item) => item.value === action)?.label ?? action;
}
