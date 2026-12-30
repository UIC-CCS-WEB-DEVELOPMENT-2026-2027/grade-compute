// What the browser checks about an email before it asks the API, in the API's words
// (spec/api.md §4). Pure functions.
export function getEmailError(email) {
    if (!email.trim()) return "Email is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Enter a valid email address.";
    return "";
}
