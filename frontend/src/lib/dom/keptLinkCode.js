// The link code from a student's link (T-JM-195), kept in this tab while its
// parent registers or logs in, until "Link a student" uses it. A browser that
// refuses storage keeps none, and the parent types the code.
const KEY = "compugrade-link-code";

export function keepLinkCode(code) {
    try {
        sessionStorage.setItem(KEY, code);
    } catch {
        // Not kept.
    }
}

// The kept code, or "" when there is none.
export function getKeptLinkCode() {
    try {
        return sessionStorage.getItem(KEY) ?? "";
    } catch {
        return "";
    }
}

export function forgetLinkCode() {
    try {
        sessionStorage.removeItem(KEY);
    } catch {
        // None was kept.
    }
}
