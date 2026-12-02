// "Link a student" (spec/roles/parent.md §2): the fields each A/B variant asks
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

// Each variant's line and fields, in the order they're asked.
export const LINK_VARIANTS = {
    code: {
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
        sent: "Request sent. The school will check it.",
    },
    details: {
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
        sent: "Request sent. The student and the school will check it.",
    },
    name_number: {
        line: "Give the student's full name and student number. The student and the school check every request.",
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
        sent: "Request sent. The student and the school will check it.",
    },
};

const INVALID_EMAIL = "Enter a valid email address.";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The values to send: each of the variant's fields, trimmed.
export function linkRequestValues(variant, values) {
    return Object.fromEntries(
        LINK_VARIANTS[variant].fields.map(({ name }) => [name, (values[name] ?? "").trim()]),
    );
}

// { field: message } for each field the API would refuse, in the fields'
// order; empty when the request can be sent.
export function checkLinkRequest(variant, values) {
    const errors = {};
    for (const { name, maxLength, required } of LINK_VARIANTS[variant].fields) {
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
