// What AccountActionsSection does (F14): download the account's data, delete the
// account after its password, and log out.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { describeApiError } from "@/services/apiErrors";
import { signOut } from "@/services/auth";
import { deleteAccount, downloadAccountData } from "@/services/profile";

// writes: useStatusWrites, so nothing else is saved meanwhile.
export function useAccountActions({ busy, setBusy, write }) {
    const navigate = useNavigate();
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");
    const [showDeleteAccount, setShowDeleteAccount] = useState(false);
    const [deleteError, setDeleteError] = useState("");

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

    return {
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
    };
}
