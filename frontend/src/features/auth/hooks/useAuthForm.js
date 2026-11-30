// The sign-in and registration form: its fields, errors and messages, the
// switch between Log In and Create Account, and the submit, which checks
// the fields, then signs a student in (or registers them) through the API
// and opens their page, or the page they were sent away from, with its
// query (spec/api.md §4). Professor, parent and admin sign-ins are verified
// and stopped (SPEC.md §6). The submit can't be sent twice.
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useApiAction } from "@/hooks/useApiAction";
import { register, signIn, signOut } from "@/services/auth";
import { validateAuthFields } from "@/features/auth/lib/accounts";

// The API's field names (spec/api.md §5.1) and the form's.
const FORM_FIELDS = {
    name: "fullName",
    email: "identifier",
    password: "password",
    passwordConfirmation: "confirmPassword",
    role: "role",
};

function toFormErrors(fieldErrors) {
    return Object.fromEntries(
        Object.entries(fieldErrors ?? {})
            .filter(([field]) => FORM_FIELDS[field])
            .map(([field, message]) => [FORM_FIELDS[field], message]),
    );
}

export function useAuthForm() {
    const navigate = useNavigate();
    const location = useLocation();
    const [activeTab, setActiveTab] = useState("login");
    const [fullName, setFullName] = useState("");
    const [registrationRole, setRegistrationRole] = useState("student");
    const [identifier, setIdentifier] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [infoMessage, setInfoMessage] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [showPasswordHints, setShowPasswordHints] = useState(false);
    const isRegister = activeTab === "register";

    const changeAuthMode = (mode) => {
        if (mode === activeTab) return;
        setActiveTab(mode);
        setFullName("");
        setRegistrationRole("student");
        setIdentifier("");
        setPassword("");
        setConfirmPassword("");
        setShowPassword(false);
        setShowConfirmPassword(false);
        setFieldErrors({});
        setShowPasswordHints(false);
        setErrorMessage("");
        setInfoMessage("");
    };

    const clearFieldError = (field) => {
        setFieldErrors((previous) => {
            const next = { ...previous };
            delete next[field];
            return next;
        });
        setErrorMessage("");
        setInfoMessage("");
    };

    const focusFirstError = (form, errors) => {
        form.elements.namedItem(Object.keys(errors)[0])?.focus?.();
    };

    // A role without a workspace yet signs in, sees why it stops here, and is
    // signed out again (SPEC.md §6, locked roles).
    const stopLockedRole = async (user, message) => {
        await signOut();
        setInfoMessage(message);
        return user;
    };

    const submit = useApiAction(async (fields) => {
        if (isRegister) {
            const user = await register({
                name: fields.fullName.trim().replace(/\s+/g, " "),
                email: fields.identifier.trim(),
                password: fields.password,
                passwordConfirmation: fields.confirmPassword,
                role: fields.role,
            });
            if (user.role === "student") return user;
            changeAuthMode("login");
            setIdentifier(user.email);
            return stopLockedRole(
                user,
                user.role === "professor"
                    ? "Professor account created. Your workspace is coming soon."
                    : "Parent account created. This workspace is not available yet.",
            );
        }
        const user = await signIn({ email: fields.identifier.trim(), password: fields.password });
        if (user.role === "student") return user;
        return stopLockedRole(
            user,
            user.role === "professor"
                ? "Login verified. The Professor Workspace is coming soon."
                : "Login verified. This workspace is not available yet.",
        );
    });

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (submit.pending) return;
        const form = event.currentTarget;
        setErrorMessage("");
        setInfoMessage("");
        const fields = { fullName, role: registrationRole, identifier, password, confirmPassword };
        const invalidFields = validateAuthFields({ ...fields, mode: activeTab });
        setFieldErrors(invalidFields);
        setShowPasswordHints(Boolean(isRegister && invalidFields.password));
        if (Object.keys(invalidFields).length) {
            focusFirstError(form, invalidFields);
            return;
        }

        const result = await submit.run(fields);
        if (!result.ok) {
            if (!result.error) return;
            const serverErrors = toFormErrors(result.error.fieldErrors);
            if (Object.keys(serverErrors).length) {
                setFieldErrors(serverErrors);
                setShowPasswordHints(Boolean(isRegister && serverErrors.password));
                focusFirstError(form, serverErrors);
            } else {
                setErrorMessage(result.error.message);
            }
            return;
        }
        if (result.data.role !== "student") return;

        const requestedPath = location.state?.from;
        const destination =
            !isRegister &&
            typeof requestedPath === "string" &&
            (requestedPath === "/settings" ||
                requestedPath.startsWith("/settings?") ||
                requestedPath.startsWith("/student/"))
                ? requestedPath
                : "/student/dashboard";
        navigate(destination, { replace: true });
    };

    return {
        activeTab,
        fullName,
        setFullName,
        registrationRole,
        setRegistrationRole,
        identifier,
        setIdentifier,
        password,
        setPassword,
        confirmPassword,
        setConfirmPassword,
        showPassword,
        setShowPassword,
        showConfirmPassword,
        setShowConfirmPassword,
        errorMessage,
        setErrorMessage,
        infoMessage,
        setInfoMessage,
        fieldErrors,
        showPasswordHints,
        isRegister,
        changeAuthMode,
        clearFieldError,
        handleSubmit,
        pending: submit.pending,
        isSlow: submit.isSlow,
    };
}
