// Each role's place in the app (SPEC.md §6 and the role specs' Screens
// sections): where it lands after signing in, and the addresses it may open.
// Settings, Help and a student's link are everyone's; every other address belongs
// to one role.

// Every role, for the addresses all of them share (Settings, Help).
export const ROLES = ["student", "professor", "parent"];

// The landing page of each role.
const HOMES = {
    student: "/student/dashboard",
    professor: "/professor/classes",
    parent: "/parent",
};

// The first part of every address a role owns.
const AREAS = {
    student: "/student",
    professor: "/professor",
    parent: "/parent",
};

// The addresses every role has.
const SHARED = ["/settings", "/help", "/link"];

// Where a signed-in user lands; the login page for nobody.
export function homeFor(user) {
    return HOMES[user?.role] ?? "/";
}

// Whether `path` (with its query) is one of `role`'s addresses or everyone's: the
// way back after signing in may only lead there.
export function canOpen(role, path) {
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return false;
    const pathname = path.split(/[?#]/)[0];
    const area = AREAS[role];
    return (
        SHARED.includes(pathname) ||
        (area !== undefined && (pathname === area || pathname.startsWith(`${area}/`)))
    );
}
