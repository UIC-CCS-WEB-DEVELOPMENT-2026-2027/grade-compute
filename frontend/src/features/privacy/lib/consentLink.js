// What a parent's or guardian's link holds (F31, T-JM-128). It comes after the #,
// which browsers send to no server. Pure functions.

// The token, or null when the link isn't whole.
export function readConsentLink(hash) {
    return new URLSearchParams(hash.replace(/^#/, "")).get("token") || null;
}
