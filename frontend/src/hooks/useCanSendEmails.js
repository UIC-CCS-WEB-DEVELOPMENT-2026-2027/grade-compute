// Whether the site can send emails (SPEC.md §6), as registering asks: what depends on
// them isn't offered where it can't. null until it's known. If the question can't be
// answered, it counts as yes, and the API says so when it isn't.
import { useApiData } from "@/hooks/useApiData";
import { fetchRegisterOptions } from "@/services/auth";

// enabled: false skips the question, for a role that has no use for it.
export function useCanSendEmails({ enabled = true } = {}) {
    const options = useApiData(enabled ? ["register-options"] : null, (signal) =>
        fetchRegisterOptions({ signal }),
    );
    if (options.data) return options.data.emailCode;
    return options.error ? true : null;
}
