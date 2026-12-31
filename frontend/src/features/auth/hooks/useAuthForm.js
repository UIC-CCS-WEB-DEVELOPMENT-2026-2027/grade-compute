// The sign-in and registration form: its fields, errors and messages, the
// switch between Log In and Create Account, and the submit, which checks
// the fields, then signs the user in (or registers them) through the API and
// opens their role's landing page, or the page of theirs they were sent away
// from, with its query (spec/api.md §4, T-JM-62). The submit can't be sent
// twice.
//
// Where the site can send emails, registering has three steps (T-JM-177): the
// email, the code sent to it, and the rest of the account. The first two can be
// skipped.
//
// "Forgot password?" opens a form of its own (ForgotPassword, T-JM-125). The page a reset
// link opens sends people here too: to ask for a new link, or with the password saved.
// The page a student's link opens (T-JM-195) sends a parent here to register, or to log in.
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { canOpen, homeFor } from "@/app/roles";
import { useApiAction } from "@/hooks/useApiAction";
import { setDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { useApiData } from "@/hooks/useApiData";
import {
    checkRegisterCode,
    fetchRegisterOptions,
    register,
    sendRegisterCode,
    signIn,
} from "@/services/auth";
import { NO_CONSENT, getConsentErrors, toConsentFields } from "@/lib/consent";
import { getEmailError } from "@/lib/email";
import { validateAuthFields } from "@/features/auth/lib/accounts";

// The answers about consent (lib/consent) and the API's fields.
const CONSENT_FIELDS = {
    age: "isMinor",
    parentEmail: "parentEmail",
    accepted: "privacyAccepted",
};

// The API's field names (spec/api.md §5.1) and the form's.
const FORM_FIELDS = {
    name: "fullName",
    email: "identifier",
    password: "password",
    passwordConfirmation: "confirmPassword",
    role: "role",
    professorCode: "professorCode",
    ...Object.fromEntries(Object.values(CONSENT_FIELDS).map((field) => [field, field])),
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
    // The role to register with, from a student's link.
    const registerAs = location.state?.registerAs;
    const startRole = registerAs ?? "student";
    const [activeTab, setActiveTab] = useState(registerAs ? "register" : "login");
    const [fullName, setFullName] = useState("");
    const [registrationRole, setRegistrationRole] = useState(startRole);
    // How a new student's screens look (F29): "standard" or "simple".
    const [registrationView, setRegistrationView] = useState("standard");
    const [professorCode, setProfessorCode] = useState("");
    const [consent, setConsent] = useState(NO_CONSENT);
    const [identifier, setIdentifier] = useState(location.state?.email ?? "");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [showPasswordHints, setShowPasswordHints] = useState(false);
    const isRegister = activeTab === "register";
    // "email", "code" or "details". Until the API says whether it sends codes, the
    // email comes first: it is needed either way.
    const [registerStep, setRegisterStep] = useState("email");
    const [isEmailConfirmed, setIsEmailConfirmed] = useState(false);
    const options = useApiData(isRegister ? ["register-options"] : null, (signal) =>
        fetchRegisterOptions({ signal }),
    );
    const asksEmailCode = options.data ? Boolean(options.data.emailCode) : !options.error;
    const step = !isRegister ? "login" : asksEmailCode ? registerStep : "details";
    // The professor code is asked for only where the site has one (T-JM-171), and
    // after the email is confirmed (T-JM-177).
    const hasProfessorCode =
        isRegister && registrationRole === "professor" && Boolean(options.data?.professorCode);
    const asksProfessorCode = hasProfessorCode && (isEmailConfirmed || !asksEmailCode);

    // Each step starts at its top: the code's own field takes the focus itself.
    const titleRef = useRef(null);
    const goTo = (next) => {
        setErrorMessage("");
        setFieldErrors({});
        setRegisterStep(next);
    };
    const shownStep = useRef(registerStep);
    useEffect(() => {
        if (shownStep.current === registerStep) return;
        shownStep.current = registerStep;
        if (registerStep !== "code" && isRegister) titleRef.current?.focus();
    }, [registerStep, isRegister]);

    const [isForgotten, setIsForgotten] = useState(Boolean(location.state?.forgotPassword));
    const wasForgotten = useRef(isForgotten);
    useEffect(() => {
        if (wasForgotten.current && !isForgotten && !isRegister) titleRef.current?.focus();
        wasForgotten.current = isForgotten;
    }, [isForgotten, isRegister]);

    const changeAuthMode = (mode) => {
        if (mode === activeTab) return;
        setActiveTab(mode);
        setIsForgotten(false);
        setFullName("");
        setRegistrationRole(startRole);
        setRegistrationView("standard");
        setProfessorCode("");
        setConsent(NO_CONSENT);
        setIdentifier("");
        setPassword("");
        setConfirmPassword("");
        setShowPassword(false);
        setShowConfirmPassword(false);
        setFieldErrors({});
        setShowPasswordHints(false);
        setErrorMessage("");
        setRegisterStep("email");
        setIsEmailConfirmed(false);
    };

    const clearFieldError = (field) => {
        setFieldErrors((previous) => {
            const next = { ...previous };
            delete next[field];
            return next;
        });
        setErrorMessage("");
    };

    const changeConsent = (changes) => {
        setConsent((previous) => ({ ...previous, ...changes }));
        Object.keys(changes).forEach((name) => clearFieldError(CONSENT_FIELDS[name]));
    };

    const focusFirstError = (form, errors) => {
        const [field] = Object.keys(errors);
        const control = document.getElementById(field) ?? form.elements.namedItem(field);
        control?.focus?.();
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
                ...toConsentFields(consent, fields.role === "student"),
            });
            // The first screen draws with the new account's choice, not with
            // what this browser remembers of another account.
            setDisplayPreferences(displayPreferences);
            return user;
        }
        return signIn({ email: fields.identifier.trim(), password: fields.password });
    });

    // The email's step: sends the code, or goes on when none is needed.
    const send = useApiAction(sendRegisterCode);
    const sendCode = async (form) => {
        const emailError = getEmailError(identifier);
        if (emailError) {
            setFieldErrors({ identifier: emailError });
            focusFirstError(form, { identifier: emailError });
            return;
        }
        const result = await send.run(identifier.trim());
        if (result.ok) {
            setIsEmailConfirmed(result.data.confirmed);
            goTo(result.data.confirmed ? "details" : "code");
            return;
        }
        if (!result.error) return;
        const serverErrors = toFormErrors(result.error.fieldErrors);
        setFieldErrors(serverErrors);
        focusFirstError(form, serverErrors);
        if (!serverErrors.identifier) setErrorMessage(result.error.message);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (submit.pending || send.pending) return;
        if (step === "email") {
            setErrorMessage("");
            await sendCode(event.currentTarget);
            return;
        }
        const form = event.currentTarget;
        setErrorMessage("");
        const fields = { fullName, role: registrationRole, identifier, password, confirmPassword };
        const invalidFields = {
            ...validateAuthFields({ ...fields, mode: activeTab }),
            ...(isRegister &&
                getConsentErrors(consent, {
                    isStudent: registrationRole === "student",
                    ownEmail: identifier,
                })),
        };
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
        consent,
        changeConsent,
        // Without emails, the site can't ask a parent or guardian (F31).
        canAskParent: options.data?.emailCode !== false,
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
        step,
        titleRef,
        isEmailConfirmed,
        // A professor who skipped the code adds the professor code later.
        waitsWithProfessorCode: hasProfessorCode && !asksProfessorCode,
        skipEmailCode: () => goTo("details"),
        changeEmail: () => {
            setIsEmailConfirmed(false);
            goTo("email");
        },
        emailCode: {
            email: identifier.trim(),
            check: checkRegisterCode,
            onConfirmed: () => {
                setIsEmailConfirmed(true);
                goTo("details");
            },
            resend: () => sendRegisterCode(identifier.trim()),
        },
        isForgotten,
        openForgotten: () => {
            setErrorMessage("");
            setFieldErrors({});
            setIsForgotten(true);
        },
        closeForgotten: (email) => {
            setIdentifier(email);
            setIsForgotten(false);
        },
        passwordSaved: !isRegister && Boolean(location.state?.passwordSaved),
        changeAuthMode,
        clearFieldError,
        handleSubmit,
        pending: submit.pending || send.pending,
        isSlow: submit.isSlow || send.isSlow || (step === "email" && options.isSlow),
    };
}
