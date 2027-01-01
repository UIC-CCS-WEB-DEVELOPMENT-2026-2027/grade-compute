// What AccountActionsSection does (F14): download the account's data and a student's
// grades, delete the account after its password, and log out.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getGradeRows, toCsv } from "@/features/settings/lib/gradesCsv";
import { clearDisplayPreferences } from "@/hooks/useDisplayPreferences";
import { downloadFile } from "@/lib/dom/downloadFile";
import { describeApiError } from "@/services/apiErrors";
import { signOut } from "@/services/auth";
import { fetchEnrolments } from "@/services/enrolments";
import { deleteAccount, downloadAccountData } from "@/services/profile";
import { fetchStudentSemesters } from "@/services/semesters";

// writes: useStatusWrites, so nothing else is saved meanwhile.
export function useAccountActions({ busy, setBusy, write, updateStatus }) {
    const navigate = useNavigate();
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [deletePassword, setDeletePassword] = useState("");
    const [showDeleteAccount, setShowDeleteAccount] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    const downloadData = () => write(() => downloadAccountData(), "Your data was downloaded.");

    // Every semester is read before anything is saved, so a file never leaves one out.
    const downloadGrades = () =>
        write(async () => {
            const semesters = await Promise.all(
                (await fetchStudentSemesters()).map(async (semester) => ({
                    ...semester,
                    enrolments: await fetchEnrolments(semester),
                })),
            );
            if (semesters.every(({ enrolments }) => enrolments.length === 0)) {
                updateStatus("You have no grades to download yet.");
                return;
            }
            const text = toCsv(getGradeRows(semesters));
            downloadFile(text, "compugrade-grades.csv", "text/csv;charset=utf-8");
            updateStatus("Your grades were downloaded.");
        });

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
        downloadGrades,
        showDeleteAccount,
        setShowDeleteAccount,
        deletePassword,
        setDeletePassword,
        deleteError,
        confirmDeleteAccount,
    };
}
