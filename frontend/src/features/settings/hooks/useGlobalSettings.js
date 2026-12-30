// Everything the Settings page keeps track of and does, apart from its
// markup: the open section, the signed-in user's profile and photo from the
// API (spec/api.md §5.2), the status line, notifications, the logout
// confirmation, and the Security flow (password and sessions). The state
// lives here, above the sections, so a half-done password change survives a
// switch to another section. Two-factor sign-in and a
// code by email aren't offered with the back end (F14).
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getSpaceSplitInitials } from "@/lib/format";
import { resizePhoto } from "@/features/settings/resizePhoto";
import {
    clearDisplayPreferences,
    setDisplayPreferences,
    useDisplayPreferences,
} from "@/hooks/useDisplayPreferences";
import { useApiData } from "@/hooks/useApiData";
import { describeApiError } from "@/services/apiErrors";
import { getSession, signOut, updateUser } from "@/services/auth";
import {
    changePassword,
    deleteAccount,
    downloadAccountData,
    endOtherSessions,
    endSession,
    fetchPhoto,
    fetchProfile,
    fetchSessions,
    saveNotification,
    savePhoto,
    saveProfile,
} from "@/services/profile";

const PHOTO_ERRORS = {
    unreadable: "That image couldn't be read. Try another file.",
    "too-large": "This photo is too large.",
};

// The Account form's fields and the API's.
const API_FIELDS = {
    fullName: "name",
    username: "username",
    studentId: "studentNumber",
    program: "program",
    yearLevel: "yearLevel",
    bio: "bio",
};

// The notification switches and the API's fields.
const NOTIFICATION_FIELDS = {
    email: "emailNotifications",
    system: "systemNotifications",
    assignments: "gradeNotifications",
};

function toForm(profile) {
    return {
        fullName: profile?.name ?? "",
        email: profile?.email ?? "",
        username: profile?.username ?? "",
        studentId: profile?.studentNumber ?? "",
        program: profile?.program ?? "",
        yearLevel: profile?.yearLevel ?? "",
        bio: profile?.bio ?? "",
    };
}

// A session as the Security section lists it (GET /api/sessions).
function toSession(session) {
    const lastActive = new Date(session.lastActiveAt).toLocaleString("en-PH", {
        timeZone: "Asia/Manila",
        dateStyle: "medium",
        timeStyle: "short",
    });
    return {
        id: session.id,
        device: session.device,
        browser: session.browser,
        location: "",
        lastActive: session.current ? "Active now" : lastActive,
        loginDate: lastActive,
        isCurrent: session.current,
        isActive: true,
    };
}

export function useGlobalSettings() {
    const navigate = useNavigate();
    // /settings?section=parents, from a parent's request (F4), opens Account at
    // Parents and guardians, until another section is chosen.
    const [searchParams] = useSearchParams();
    const [opensAtParents, setOpensAtParents] = useState(
        () => searchParams.get("section") === "parents",
    );
    const [activeSection, setActiveSection] = useState(opensAtParents ? "Account" : "Profile");
    const profileRead = useApiData(["profile"], (signal) => fetchProfile({ signal }));
    const apiProfile = profileRead.data;
    const photoRead = useApiData(apiProfile?.hasPhoto ? ["photo"] : null, (signal) =>
        fetchPhoto({ signal }),
    );
    const sessionsRead = useApiData(["sessions"], (signal) => fetchSessions({ signal }));
    // What the student has typed in Account, over the saved profile.
    const [edits, setEdits] = useState({});
    const [isAccountEditing, setIsAccountEditing] = useState(true);
    // Whether a verified professor is asked about their new name (T-JM-171).
    const [asksAboutName, setAsksAboutName] = useState(false);
    const [selectedImage, setSelectedImage] = useState("");
    // The photo just saved, shown before (or without) reading it back.
    const [savedPhoto, setSavedPhoto] = useState(null);
    const [statusMessage, setStatusMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirm: "" });
    const [passwordFieldErrors, setPasswordFieldErrors] = useState({});
    const [visiblePasswords, setVisiblePasswords] = useState({});
    const [securityView, setSecurityView] = useState("overview");
    const [passwordStep, setPasswordStep] = useState("new");
    const [securityError, setSecurityError] = useState("");
    const [sessionDetails, setSessionDetails] = useState(null);
    const [confirmCurrentLogout, setConfirmCurrentLogout] = useState(false);
    const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");
    const [showDeleteAccount, setShowDeleteAccount] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    const profile = {
        ...toForm(apiProfile),
        ...edits,
        profilePicture: savedPhoto ?? photoRead.data ?? "",
        loginSessions: (sessionsRead.data ?? []).map(toSession),
    };
    const displayPreferences = useDisplayPreferences();
    const notifications = {
        email: apiProfile?.emailNotifications ?? true,
        system: apiProfile?.systemNotifications ?? true,
        assignments: apiProfile?.gradeNotifications ?? true,
    };

    const updateStatus = (message) => {
        setStatusMessage(message);
        window.clearTimeout(updateStatus.timeoutId);
        updateStatus.timeoutId = window.setTimeout(() => setStatusMessage(""), 4000);
    };

    // Runs one write at a time; the status line says what went wrong.
    async function write(action, success) {
        if (busy) return false;
        setBusy(true);
        try {
            await action();
            if (success) updateStatus(success);
            return true;
        } catch (failure) {
            const problem = describeApiError(failure);
            if (problem) updateStatus(problem.message);
            return false;
        } finally {
            setBusy(false);
        }
    }

    const chooseSection = (section) => {
        setActiveSection(section);
        setOpensAtParents(false);
    };

    const handleAccountInput = (event) => {
        const { name, value } = event.target;
        setEdits((prev) => ({ ...prev, [name]: value }));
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

    const saveProfilePicture = async () => {
        if (!selectedImage) {
            updateStatus("Choose an image first.");
            return;
        }
        const saved = await write(() => savePhoto(selectedImage), "Profile picture saved.");
        if (saved) {
            setSavedPhoto(selectedImage);
            setSelectedImage("");
        }
    };

    const saveAccountChanges = async ({ hasAgreed = false } = {}) => {
        const newName = edits.fullName?.trim();
        const losesVerification =
            Boolean(newName) && newName !== apiProfile?.name && getSession().user?.isVerified;
        if (losesVerification && !hasAgreed) {
            setAsksAboutName(true);
            return;
        }
        setAsksAboutName(false);
        const changes = Object.fromEntries(
            Object.entries(edits)
                .filter(([name]) => API_FIELDS[name])
                .map(([name, value]) => [API_FIELDS[name], value.trim() === "" ? null : value]),
        );
        if (Object.keys(changes).length === 0) {
            setIsAccountEditing(false);
            updateStatus("Account details updated.");
            return;
        }
        const saved = await write(async () => {
            profileRead.setData(await saveProfile(changes));
        }, "Account details updated.");
        if (saved) {
            setEdits({});
            setIsAccountEditing(false);
            if (losesVerification) updateUser({ isVerified: false });
        }
    };

    // "Keep my name": what else was typed stays, to save next.
    const keepName = () => {
        setEdits((prev) =>
            Object.fromEntries(Object.entries(prev).filter(([name]) => name !== "fullName")),
        );
        setAsksAboutName(false);
    };

    const toggleNotification = (key) => {
        const field = NOTIFICATION_FIELDS[key];
        write(async () => {
            profileRead.setData(await saveNotification(field, !notifications[key]));
        });
    };

    // A display choice, saved on the account at once; the others keep their
    // value. It changes every screen only once the API has saved it, so a
    // failed save leaves the switch as it was, with the API's message.
    const saveDisplay = (choice) =>
        write(async () => {
            const saved = await saveProfile({ displayPreferences: choice });
            profileRead.setData(saved);
            setDisplayPreferences(saved.displayPreferences);
        });

    // Easier reading (F21).
    const easierReading = displayPreferences.reading === "easier";
    const toggleEasierReading = () => saveDisplay({ reading: easierReading ? null : "easier" });

    // Simple view (F29), for students.
    const simpleView = displayPreferences.view === "simple";
    const toggleSimpleView = () => saveDisplay({ view: simpleView ? null : "simple" });

    const togglePasswordVisibility = (field) => {
        setVisiblePasswords((prev) => ({ ...prev, [field]: !prev[field] }));
    };

    // PUT /api/user/password: F1's rules; signs out every other session.
    const continuePasswordChange = async (event) => {
        event.preventDefault();
        setSecurityError("");
        const emptyFields = ["current", "next", "confirm"].filter((field) => !passwordForm[field]);
        if (emptyFields.length) {
            setPasswordFieldErrors(
                Object.fromEntries(
                    emptyFields.map((field) => [field, "Please fill out this field."]),
                ),
            );
            return;
        }
        setPasswordFieldErrors({});
        if (passwordForm.next !== passwordForm.confirm) {
            setSecurityError("Passwords do not match.");
            return;
        }
        if (busy) return;
        setBusy(true);
        try {
            await changePassword({
                currentPassword: passwordForm.current,
                password: passwordForm.next,
                passwordConfirmation: passwordForm.confirm,
            });
            setPasswordStep("success");
            setPasswordForm({ current: "", next: "", confirm: "" });
            setVisiblePasswords({});
            sessionsRead.reload();
        } catch (failure) {
            const problem = describeApiError(failure);
            if (problem) setSecurityError(problem.message);
        } finally {
            setBusy(false);
        }
    };

    const beginPasswordFlow = () => {
        setSecurityView("password");
        setPasswordStep("new");
        setPasswordForm({ current: "", next: "", confirm: "" });
        setPasswordFieldErrors({});
        setVisiblePasswords({});
        setSecurityError("");
    };

    const logoutSession = async (session) => {
        if (session.isCurrent) {
            if (await signOut()) navigate("/");
            return;
        }
        const ended = await write(() => endSession(session.id), "Session signed out.");
        if (ended) {
            sessionsRead.reload();
            setSessionDetails(null);
            setConfirmCurrentLogout(false);
        }
    };

    const logoutAllOtherSessions = async () => {
        const ended = await write(() => endOtherSessions(), "Other sessions signed out.");
        if (ended) sessionsRead.reload();
        setConfirmLogoutAll(false);
        setSessionDetails(null);
    };

    const downloadData = () => write(() => downloadAccountData(), "Your data was downloaded.");

    const confirmDeleteAccount = async () => {
        setDeleteError("");
        if (!deletePassword) {
            setDeleteError("Enter your password to delete your account.");
            return;
        }
        if (busy) return;
        setBusy(true);
        try {
            await deleteAccount(deletePassword);
            clearDisplayPreferences();
            if (await signOut()) navigate("/");
        } catch (failure) {
            const problem = describeApiError(failure);
            if (problem) setDeleteError(problem.fieldErrors.password ?? problem.message);
        } finally {
            setBusy(false);
        }
    };

    // The confirmed Log Out signs out and opens the login page (AUDIT B1).
    const confirmLogout = async () => {
        setShowLogoutConfirm(false);
        if (await signOut()) navigate("/");
    };

    const profileInitials = getSpaceSplitInitials(profile.fullName);
    const passwordRequirements = [
        { label: "At least 1 uppercase", met: /[A-Z]/.test(passwordForm.next) },
        { label: "At least 1 number", met: /\d/.test(passwordForm.next) },
        { label: "At least 1 special character", met: /[^A-Za-z0-9\s]/.test(passwordForm.next) },
        { label: "At least 8 characters", met: passwordForm.next.length >= 8 },
    ];
    const passwordStrength = passwordRequirements.filter(({ met }) => met).length;

    // Everything the Security section shows and changes. It stays here, so
    // it lives on while another section is open.
    const security = {
        profile,
        sessionsLoading: sessionsRead.isLoading,
        busy,
        securityView,
        setSecurityView,
        passwordStep,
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
        sessionDetails,
        setSessionDetails,
        confirmCurrentLogout,
        setConfirmCurrentLogout,
        confirmLogoutAll,
        setConfirmLogoutAll,
        beginPasswordFlow,
        continuePasswordChange,
        logoutSession,
        logoutAllOtherSessions,
    };

    return {
        loading: profileRead.isLoading,
        isSlow: profileRead.isSlow,
        loadError: profileRead.data ? null : profileRead.error,
        reload: profileRead.reload,
        busy,
        activeSection,
        chooseSection,
        opensAtParents,
        profile,
        profileInitials,
        selectedImage,
        isAccountEditing,
        setIsAccountEditing,
        handleAccountInput,
        handleImageSelect,
        saveProfilePicture,
        saveAccountChanges,
        asksAboutName,
        setAsksAboutName,
        keepName,
        notifications,
        toggleNotification,
        easierReading,
        toggleEasierReading,
        simpleView,
        toggleSimpleView,
        showLogoutConfirm,
        setShowLogoutConfirm,
        confirmLogout,
        downloadData,
        showDeleteAccount,
        setShowDeleteAccount,
        deletePassword,
        setDeletePassword,
        deleteError,
        confirmDeleteAccount,
        security,
        statusMessage,
    };
}
