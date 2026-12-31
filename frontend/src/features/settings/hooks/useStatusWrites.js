// One write at a time, with a status line that says how it went (F14), for Settings
// and for the account actions an account without consent still has (F31).
import { useState } from "react";
import { describeApiError } from "@/services/apiErrors";

export function useStatusWrites() {
    const [statusMessage, setStatusMessage] = useState("");
    const [busy, setBusy] = useState(false);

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

    return { statusMessage, updateStatus, busy, setBusy, write };
}
