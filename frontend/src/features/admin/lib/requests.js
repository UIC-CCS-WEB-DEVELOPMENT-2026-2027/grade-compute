// Verification requests on the administrator's screens (spec/roles/admin.md §5,
// T-JM-72): each status's name, the same words the student sees on My Subjects.

export const REQUEST_STATUSES = [
    { value: "pending", label: "Waiting" },
    { value: "link_proposed", label: "Link proposed" },
    { value: "linked", label: "Linked" },
    { value: "rejected", label: "Not verified" },
];

// "Waiting" for "pending", or the status itself if it isn't known.
export function requestStatusLabel(status) {
    return REQUEST_STATUSES.find((item) => item.value === status)?.label ?? status;
}

// "IT101 · BSIT-2A · Maria Santos" for a class from GET /api/admin/classes.
export function describeClass(schoolClass) {
    return [schoolClass.subjectCode, schoolClass.programSection, schoolClass.professorName]
        .filter(Boolean)
        .join(" · ");
}
