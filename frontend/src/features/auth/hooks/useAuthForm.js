// The sign-in and registration form: its fields, errors and messages, the
// switch between Log In and Create Account, and the submit, which checks
// the fields, then signs the user in (or registers them) through the API and
// opens their role's landing page, or the page of theirs they were sent away
// from, with its query (spec/api.md §4, T-JM-62). A pending professor then
// sees only that they're waiting for approval (RequireRole). The submit can't
// be sent twice.
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { canOpen, homeFor } from "@/app/roles";
import { useApiAction } from "@/hooks/useApiAction";
import { setDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { useApiData } from "@/hooks/useApiData";
import { fetchRegisterOptions, register, signIn } from "@/services/auth";
import { validateAuthFields } from "@/features/auth/lib/accounts";

// The API's field names (spec/api.md §5.1) and the form's.
const FORM_FIELDS = {
    name: "fullName",
    email: "identifier",
    password: "password",
    passwordConfirmation: "confirmPassword",
    role: "role",
    professorCode: "professorCode",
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
    // How a new student's screens look (F29): "standard" or "simple".
    const [registrationView, setRegistrationView] = useState("standard");
    const [professorCode, setProfessorCode] = useState("");
    const [identifier, setIdentifier] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [showPasswordHints, setShowPasswordHints] = useState(false);
    const isRegister = activeTab === "register";
    // The professor code is asked for only where the site has one (T-JM-171).
    const isProfessor = isRegister && registrationRole === "professor";
    const options = useApiData(isProfessor ? ["register-options"] : null, (signal) =>
        fetchRegisterOptions({ signal }),
    );
    const asksProfessorCode = isProfessor && Boolean(options.data?.professorCode);

    const changeAuthMode = (mode) => {
        if (mode === activeTab) return;
        setActiveTab(mode);
        setFullName("");
        setRegistrationRole("student");
        setRegistrationView("standard");
        setProfessorCode("");
        setIdentifier("");
        setPassword("");
        setConfirmPassword("");
        setShowPassword(false);
        setShowConfirmPassword(false);
        setFieldErrors({});
        setShowPasswordHints(false);
        setErrorMessage("");
    };

    const clearFieldError = (field) => {
        setFieldErrors((previous) => {
            const next = { ...previous };
            delete next[field];
            return next;
        });
        setErrorMessage("");
    };

    const focusFirstError = (form, errors) => {
        form.elements.namedItem(Object.keys(errors)[0])?.focus?.();
    };

    const submit = useApiAction(async (fields) => {
        if (isRegister) {
            const isSimple = fields.role === "student" && registrationView === "simple";
            const displayPreferences = isSimple ? { view: "simple" } : undefined;
            const user = await register({
                name: fields.fullName.trim().replace(/\s+/g, " "),
                email: fields.identifier.trim(),
                password: fields.password,
                passwordConfirmation: fields.confirmPassword,
                role: fields.role,
                displayPreferences,
                professorCode: (asksProfessorCode && professorCode.trim()) || undefined,
            });
            // The first screen draws with the new account's choice, not with
            // what this browser remembers of another account.
            setDisplayPreferences(displayPreferences);
            return user;
        }
        return signIn({ email: fields.identifier.trim(), password: fields.password });
    });

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (submit.pending) return;
        const form = event.currentTarget;
        setErrorMessage("");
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

        const user = result.data;
        const requestedPath = location.state?.from;
        const destination =
            !isRegister && canOpen(user.role, requestedPath) ? requestedPath : homeFor(user);
        navigate(destination, { replace: true });
    };

    return {
        activeTab,
        fullName,
        setFullName,
        registrationRole,
        setRegistrationRole,
        registrationView,
        setRegistrationView,
        asksProfessorCode,
        professorCode,
        setProfessorCode,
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
