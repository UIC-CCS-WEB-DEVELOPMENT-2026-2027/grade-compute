// Everything the Settings page keeps track of and does, apart from its
// markup: the open section, the account (saved in this browser), the photo,
// the status line, notifications, the logout confirmation, and the whole
// Security flow. The state lives here, above the sections, so a half-done
// password change survives a switch to another section and the page's Help
// button can open the Security help (docs/AUDIT.md B2). Known bugs B1, B3
// to B6 and B21 are kept as they are.
import { useEffect, useState } from "react";
import {
    hasLocalPassword,
    loadLocalAccount,
    saveLocalAccount,
    saveLocalPassword,
    saveLocalLoginSessions,
    verifyLocalPassword,
} from "@/services/localAccountStore";
import {
    createPrototypeChallenge,
    getVerifiedMethods,
    verifyPrototypeChallenge,
} from "@/services/prototypeVerification";
import { getSpaceSplitInitials } from "@/lib/format";
import { resizePhoto } from "@/features/settings/resizePhoto";

const legacySettingsThemeStorageKey = "compugrade-settings-theme";

const PHOTO_ERRORS = {
    unreadable: "That image couldn't be read. Try another file.",
    "too-large": "This photo is too large.",
};

// onLogout(): called by the confirmed Log Out (never passed today, B1).
export function useGlobalSettings(onLogout) {
    const [activeSection, setActiveSection] = useState("Profile");
    const [profile, setProfile] = useState(loadLocalAccount);
    const [isAccountEditing, setIsAccountEditing] = useState(true);
    const [selectedImage, setSelectedImage] = useState("");
    const [statusMessage, setStatusMessage] = useState("");
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirm: "" });
    const [passwordFieldErrors, setPasswordFieldErrors] = useState({});
    const [visiblePasswords, setVisiblePasswords] = useState({});
    const [passwordIsSet, setPasswordIsSet] = useState(hasLocalPassword);
    const [securityView, setSecurityView] = useState("overview");
    const [passwordStep, setPasswordStep] = useState("current");
    const [verificationMethod, setVerificationMethod] = useState("email");
    const [verificationChallenge, setVerificationChallenge] = useState(null);
    const [verificationCode, setVerificationCode] = useState("");
    const [securityError, setSecurityError] = useState("");
    const [verificationFeedback, setVerificationFeedback] = useState("");
    const [sessionDetails, setSessionDetails] = useState(null);
    const [confirmCurrentLogout, setConfirmCurrentLogout] = useState(false);
    const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
    const [helpDialog, setHelpDialog] = useState(null);
    const [notifications, setNotifications] = useState({
        email: true,
        system: true,
        assignments: true,
    });
    useEffect(() => {
        localStorage.removeItem(legacySettingsThemeStorageKey);
    }, []);

    useEffect(() => {
        saveLocalAccount(profile);
    }, [profile]);

    const updateStatus = (message) => {
        setStatusMessage(message);
        window.clearTimeout(updateStatus.timeoutId);
        updateStatus.timeoutId = window.setTimeout(() => setStatusMessage(""), 2400);
    };

    const handleAccountInput = (event) => {
        const { name, value } = event.target;
        setProfile((prev) => ({ ...prev, [name]: value }));
    };

    const handleImageSelect = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!["image/jpeg", "image/jpg", "image/png"].includes(file.type)) {
            updateStatus("Please choose a JPG, JPEG, or PNG image.");
            return;
        }

        // A choice that fails also clears the one before it, so Save photo
        // never saves an older photo than the one just chosen.
        const result = await resizePhoto(file);
        if (!result.ok) {
            setSelectedImage("");
            updateStatus(PHOTO_ERRORS[result.reason]);
            return;
        }
        setSelectedImage(result.dataUrl);
    };

    const saveProfilePicture = () => {
        if (!selectedImage) {
            updateStatus("Choose an image first.");
            return;
        }

        setProfile((prev) => ({ ...prev, profilePicture: selectedImage }));
        updateStatus("Profile picture saved.");
    };

    const saveAccountChanges = () => {
        saveLocalAccount(profile);
        setIsAccountEditing(false);
        updateStatus("Account details updated.");
    };

    const toggleNotification = (key) => {
        setNotifications((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const togglePasswordVisibility = (field) => {
        setVisiblePasswords((prev) => ({ ...prev, [field]: !prev[field] }));
    };

    const continuePasswordChange = async (event) => {
        event.preventDefault();
        setSecurityError("");
        const requiredFields = passwordIsSet ? ["current", "next", "confirm"] : ["next", "confirm"];
        const emptyFields = requiredFields.filter((field) => !passwordForm[field]);
        if (emptyFields.length) {
            setPasswordFieldErrors(
                Object.fromEntries(
                    emptyFields.map((field) => [field, "Please fill out this field."]),
                ),
            );
            return;
        }
        setPasswordFieldErrors({});

        if (passwordIsSet) {
            try {
                const isCurrentPasswordValid = await verifyLocalPassword(passwordForm.current);
                if (!isCurrentPasswordValid) {
                    setSecurityError("Current password is incorrect.");
                    return;
                }
            } catch {
                setSecurityError("Could not verify your current password. Please try again.");
                return;
            }
        }

        if (passwordForm.next.length < 8) {
            setSecurityError("Your new password must be at least 8 characters.");
            return;
        }
        if (!/[A-Z]/.test(passwordForm.next) || !/\d/.test(passwordForm.next)) {
            setSecurityError(
                "Your new password must include at least one uppercase letter and one number.",
            );
            return;
        }
        if (passwordForm.next !== passwordForm.confirm) {
            setSecurityError("The new passwords do not match.");
            return;
        }

        try {
            if (passwordIsSet && (await verifyLocalPassword(passwordForm.next))) {
                setSecurityError("Your new password must be different from your current password.");
                return;
            }
            setPasswordStep("verification");
        } catch {
            setSecurityError("Could not validate your new password. Please try again.");
        }
    };

    const sendSecurityVerification = () => {
        try {
            const challenge = createPrototypeChallenge(verificationMethod);
            setVerificationChallenge(challenge);
            setVerificationCode("");
            setVerificationFeedback("");
            setSecurityError("");
        } catch {
            setSecurityError("Could not create a verification code. Please try again.");
        }
    };

    const completePasswordChange = async (event) => {
        event.preventDefault();
        setSecurityError("");
        if (!verificationChallenge) {
            setSecurityError("Request a verification code first.");
            return;
        }
        if (!verifyPrototypeChallenge(verificationChallenge.id, verificationCode.trim())) {
            setSecurityError("That verification code is incorrect or expired. Request a new code.");
            setVerificationFeedback("");
            setVerificationChallenge(null);
            return;
        }

        try {
            await saveLocalPassword(passwordForm.next);
            setPasswordIsSet(true);
            setPasswordStep("success");
            setVerificationFeedback("Your password was changed successfully.");
            setPasswordForm({ current: "", next: "", confirm: "" });
            setVisiblePasswords({});
            setVerificationChallenge(null);
        } catch {
            setSecurityError("The password could not be updated. Please try again.");
        }
    };

    const beginPasswordFlow = () => {
        setSecurityView("password");
        setPasswordStep("new");
        setPasswordForm({ current: "", next: "", confirm: "" });
        setPasswordFieldErrors({});
        setVisiblePasswords({});
        setSecurityError("");
        setVerificationFeedback("");
        setVerificationChallenge(null);
    };

    const startTwoFactorEnable = () => {
        const methods = getVerifiedMethods(profile);
        if (!methods.length) {
            setSecurityError(
                "Add and verify an email address or phone number before enabling two-factor authentication.",
            );
            return;
        }
        setVerificationMethod(methods[0].id);
        setVerificationChallenge(null);
        setVerificationCode("");
        setVerificationFeedback("");
        setSecurityError("");
        setSecurityView("twoFactor");
    };

    const finishTwoFactorEnable = (event) => {
        event.preventDefault();
        if (
            !verificationChallenge ||
            !verifyPrototypeChallenge(verificationChallenge.id, verificationCode.trim())
        ) {
            setSecurityError("That verification code is incorrect or expired. Request a new code.");
            setVerificationChallenge(null);
            return;
        }
        const updatedAccount = { ...profile, twoFactorEnabled: true };
        setProfile(updatedAccount);
        setVerificationFeedback("Two-factor authentication is now enabled.");
        setVerificationChallenge(null);
        setVerificationCode("");
        setSecurityError("");
    };

    const disableTwoFactor = () => {
        const updatedAccount = { ...profile, twoFactorEnabled: false };
        setProfile(updatedAccount);
        setSecurityView("twoFactor");
        setSecurityError("");
    };

    const updateSessions = (sessions) => {
        saveLocalLoginSessions(sessions);
        setProfile((prev) => ({ ...prev, loginSessions: sessions }));
    };

    const logoutSession = (session) => {
        const updatedSessions = profile.loginSessions.map((item) =>
            item.id === session.id ? { ...item, isActive: false, lastActive: "Signed out" } : item,
        );
        updateSessions(updatedSessions);
        setSessionDetails(null);
        setConfirmCurrentLogout(false);
    };

    const logoutAllOtherSessions = () => {
        const updatedSessions = profile.loginSessions.map((session) =>
            session.isCurrent ? session : { ...session, isActive: false, lastActive: "Signed out" },
        );
        updateSessions(updatedSessions);
        setConfirmLogoutAll(false);
        setSessionDetails(null);
    };

    const confirmLogout = () => {
        setShowLogoutConfirm(false);
        onLogout?.();
    };

    const profileInitials = getSpaceSplitInitials(profile.fullName);
    const passwordRequirements = [
        { label: "At least 1 uppercase", met: /[A-Z]/.test(passwordForm.next) },
        { label: "At least 1 number", met: /\d/.test(passwordForm.next) },
        { label: "At least 8 characters", met: passwordForm.next.length >= 8 },
    ];
    const passwordStrength = passwordRequirements.filter(({ met }) => met).length;

    // Everything the Security section shows and changes. It stays here, so
    // it lives on while another section is open, and the page's Help button
    // can open the help (B2).
    const security = {
        profile,
        securityView,
        setSecurityView,
        passwordStep,
        passwordIsSet,
        passwordForm,
        setPasswordForm,
        passwordFieldErrors,
        setPasswordFieldErrors,
        visiblePasswords,
        togglePasswordVisibility,
        passwordRequirements,
        passwordStrength,
        securityError,
        setSecurityError,
        verificationMethod,
        setVerificationMethod,
        verificationChallenge,
        setVerificationChallenge,
        verificationCode,
        setVerificationCode,
        verificationFeedback,
        setVerificationFeedback,
        sessionDetails,
        setSessionDetails,
        confirmCurrentLogout,
        setConfirmCurrentLogout,
        confirmLogoutAll,
        setConfirmLogoutAll,
        helpDialog,
        setHelpDialog,
        beginPasswordFlow,
        continuePasswordChange,
        sendSecurityVerification,
        completePasswordChange,
        startTwoFactorEnable,
        finishTwoFactorEnable,
        disableTwoFactor,
        logoutSession,
        logoutAllOtherSessions,
    };

    return {
        activeSection,
        setActiveSection,
        profile,
        profileInitials,
        selectedImage,
        isAccountEditing,
        setIsAccountEditing,
        handleAccountInput,
        handleImageSelect,
        saveProfilePicture,
        saveAccountChanges,
        notifications,
        toggleNotification,
        showLogoutConfirm,
        setShowLogoutConfirm,
        confirmLogout,
        security,
        setHelpDialog,
        statusMessage,
    };
}
