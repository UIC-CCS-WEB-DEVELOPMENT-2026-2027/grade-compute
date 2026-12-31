// The key in an emailed link that works without an account: a parent's or guardian's
// answer (F31), and stopping the weekly email (spec/roles/parent.md §8). It comes after
// the #, which browsers send to no server. Pure functions.

// The key, or null when the link isn't whole.
export function readLinkToken(hash) {
    return new URLSearchParams(hash.replace(/^#/, "")).get("token") || null;
}
