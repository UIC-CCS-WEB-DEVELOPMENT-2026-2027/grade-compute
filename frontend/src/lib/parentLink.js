// A student's link for a parent (spec/roles/parent.md §2, T-JM-195): the page
// that opens it, with the link code after the #, which browsers send to no
// server; and what a student reads about a parent's request. Pure functions.

const CODE_PATTERN = /^[A-Z0-9]{8}$/;

export function makeParentLink(code, origin) {
    return `${origin}/link#${new URLSearchParams({ code })}`;
}

// The code in an address's hash, or null when there is no whole one.
export function readParentLink(hash) {
    const code = new URLSearchParams(hash.replace(/^#/, "")).get("code")?.toUpperCase() ?? "";
    return CODE_PATTERN.test(code) ? code : null;
}

// A request that waits for the student: "Rosa Ang asks to see your official
// grades as your mother."
export function describeParentRequest({ parent, relationship }) {
    return `${parent.name} asks to see your official grades as your ${relationship.toLowerCase()}.`;
}
