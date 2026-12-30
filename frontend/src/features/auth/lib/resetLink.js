// What a reset link holds (F1, T-JM-125). It comes after the #, which browsers send to
// no server. Pure functions.

// { email, token }, or null when the link isn't whole.
export function readResetLink(hash) {
    const params = new URLSearchParams(hash.replace(/^#/, ""));
    const email = params.get("email");
    const token = params.get("token");
    return email && token ? { email, token } : null;
}
