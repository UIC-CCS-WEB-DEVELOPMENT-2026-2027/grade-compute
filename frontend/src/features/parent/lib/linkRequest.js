// "Link a student" (spec/roles/parent.md §2): the three ways, the fields each asks
// for, the browser's checks with the API's own messages
// (StoreParentLinkRequest), and what the parent sees once it's sent.

const RELATIONSHIP = {
    name: "relationship",
    label: "Relationship",
    placeholder: "e.g. Mother, Guardian",
    maxLength: 30,
    required: "Relationship is required.",
};
const STUDENT_NUMBER = {
    name: "studentNumber",
    label: "Student number",
    placeholder: "e.g. 2026-00123",
    maxLength: 30,
    required: "Student number is required.",
};

const SENT = "Request sent. The student will check it.";

// Each way's label, line, fields in the order they're asked, button, and what
// the parent sees once it's sent. The link code is first: it links at once.
export const LINK_METHODS = {
    code: {
        label: "Link code",
        line: "Ask the student to create a link code in their CompUGrade settings and give it to you.",
        fields: [
            RELATIONSHIP,
            {
                name: "code",
                label: "Link code",
                placeholder: "8 letters and digits",
                required: "Enter the link code.",
            },
        ],
        button: "Link student",
        sent: "Linked. You can now follow this student's official grades.",
    },
    details: {
        label: "Guardian details",
        line: "Use the student's student number, and your name and email exactly as the student entered them in their guardian details.",
        fields: [
            RELATIONSHIP,
            STUDENT_NUMBER,
            {
                name: "name",
                label: "Your full name",
                maxLength: 100,
                required: "Full name is required.",
            },
            {
                name: "email",
                label: "Your email",
                type: "email",
                maxLength: 255,
                required: "Email is required.",
            },
        ],
        button: "Send request",
        sent: SENT,
    },
    name_number: {
        label: "Name and student number",
        line: "Give the student's full name and student number. The student checks every request.",
        fields: [
            RELATIONSHIP,
            {
                name: "studentName",
                label: "Student's full name",
                maxLength: 255,
                required: "Full name is required.",
            },
            STUDENT_NUMBER,
        ],
        button: "Send request",
        sent: SENT,
    },
};

const INVALID_EMAIL = "Enter a valid email address.";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The values to send: the way of linking, and each of its fields, trimmed.
export function linkRequestValues(method, values) {
    return {
        method,
        ...Object.fromEntries(
            LINK_METHODS[method].fields.map(({ name }) => [name, (values[name] ?? "").trim()]),
        ),
    };
}

// { field: message } for each field the API would refuse, in the fields'
// order; empty when the request can be sent.
export function checkLinkRequest(method, values) {
    const errors = {};
    for (const { name, maxLength, required } of LINK_METHODS[method].fields) {
        const value = values[name] ?? "";
        if (!value) errors[name] = required;
        else if (maxLength && value.length > maxLength) {
            errors[name] = `Use ${maxLength} characters or fewer.`;
        } else if (name === "email" && !EMAIL_PATTERN.test(value)) errors[name] = INVALID_EMAIL;
    }
    return errors;
}

// What the parent sees about each request that isn't approved.
export const REQUEST_STATUS_LABELS = {
    waiting_for_student: "Waiting for the student to confirm",
    pending: "Waiting for the school to confirm",
    rejected: "Not approved",
};
