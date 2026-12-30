// Sign-in and registration: the field checks the browser makes before it
// asks the API. They use the API's words (spec/api.md §4), so a message
// reads the same whichever caught it. Only the API knows the most common
// passwords. Pure functions.
export const PASSWORD_REQUIREMENTS = [
    { label: "At least 8 characters", test: (value) => value.length >= 8 },
    { label: "Special character", test: (value) => /[^A-Za-z0-9\s]/.test(value) },
    { label: "Uppercase letter", test: (value) => /[A-Z]/.test(value) },
    { label: "Number", test: (value) => /[0-9]/.test(value) },
];

// The server's hash reads 72 bytes: 72 plain characters, fewer with accents or emoji.
const PASSWORD_MAX_BYTES = 72;

// The roles someone can register as (F1).
export const ACCOUNT_ROLES = ["student", "professor", "parent"];

// The views a new student chooses from (F29), and what each looks like.
export const VIEW_CHOICES = [
    { value: "standard", label: "Standard", line: "Charts and every detail" },
    { value: "simple", label: "Simple", line: "Bigger text, one thing at a time" },
];

export function getEmailError(email) {
    if (!email.trim()) return "Email is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Enter a valid email address.";
    return "";
}

// The errors of a new password typed twice: { password, confirmPassword }, or {}.
export function getNewPasswordErrors(password, confirmPassword) {
    const errors = {};
    const passwordError = getPasswordError(password);
    if (passwordError) errors.password = passwordError;
    if (!confirmPassword.trim()) errors.confirmPassword = "Please confirm your password.";
    else if (confirmPassword !== password) errors.confirmPassword = "Passwords do not match.";
    return errors;
}

export function getPasswordError(password) {
    if (!password.trim()) return "Password is required.";
    if (password.length < 8) return "Use at least 8 characters.";
    if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
        return "Use 72 characters or fewer.";
    }
    if (!PASSWORD_REQUIREMENTS.every((requirement) => requirement.test(password))) {
        return "Include an uppercase letter, a number, and a special character.";
    }
    return "";
}

export function validateAuthFields({
    mode,
    fullName = "",
    role = "student",
    identifier,
    password,
    confirmPassword = "",
}) {
    const errors = {};
    if (mode === "register") {
        if (!fullName.trim()) errors.fullName = "Full name is required.";
        else if (fullName.trim().length > 100) errors.fullName = "Use 100 characters or fewer.";
        if (!ACCOUNT_ROLES.includes(role)) errors.role = "Choose Student, Professor or Parent.";
    }
    // Sign-in leaves the rest to the API: "The email or password is incorrect."
    if (mode !== "register") {
        if (!identifier.trim()) errors.identifier = "Email is required.";
        if (!password.trim()) errors.password = "Password is required.";
        return errors;
    }
    const emailError = getEmailError(identifier);
    if (emailError) errors.identifier = emailError;
    return { ...errors, ...getNewPasswordErrors(password, confirmPassword) };
}
