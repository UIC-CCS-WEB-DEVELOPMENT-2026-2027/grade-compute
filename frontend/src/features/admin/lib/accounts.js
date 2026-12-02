// Accounts on the administrator's screens (spec/roles/admin.md §4, T-JM-73):
// each role's and status's name, and the filters' choices.

export const ROLE_LABELS = {
    student: "Student",
    professor: "Professor",
    admin: "Administrator",
    parent: "Parent",
};

export const STATUS_LABELS = {
    active: "Active",
    pending: "Waiting for approval",
    deactivated: "Deactivated",
};

// The parent link statuses as an account's page names them.
const LINK_STATUS_LABELS = {
    waiting_for_student: "Waiting for the student",
    pending: "Waiting for approval",
    approved: "Approved",
    rejected: "Rejected",
};

export function roleLabel(role) {
    return ROLE_LABELS[role] ?? role;
}

export function statusLabel(status) {
    return STATUS_LABELS[status] ?? status;
}

export function linkStatusLabel(status) {
    return LINK_STATUS_LABELS[status] ?? status;
}

// The list's address query from its filters: only the ones set, and the page
// only past the first. { role, status, search, page } → URLSearchParams init.
export function accountsQuery({ role = "", status = "", search = "", page = 1 }) {
    const query = {};
    if (role) query.role = role;
    if (status) query.status = status;
    if (search.trim()) query.search = search.trim();
    if (page > 1) query.page = String(page);
    return query;
}
