// Sends the account's answer about consent, for a form or button (F31, T-JM-128).
// useApiAction, and formError: what went wrong that no field shows.
import { useApiAction } from "@/hooks/useApiAction";
import { refreshUser } from "@/services/auth";
import { saveConsent } from "@/services/consent";

export function useSaveConsent() {
    const save = useApiAction(saveConsent);

    async function run(fields) {
        const result = await save.run(fields);
        // Another tab, or the parent or guardian, has answered by now: show that.
        if (result.error?.status === 409) refreshUser();
        return result;
    }

    const hasFieldErrors = Object.keys(save.error?.fieldErrors ?? {}).length > 0;
    return { ...save, run, formError: hasFieldErrors ? "" : (save.error?.message ?? "") };
}
