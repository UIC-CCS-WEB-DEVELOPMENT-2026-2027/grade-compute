// Whether the signed-in user still has to confirm their email (SPEC.md §6,
// T-JM-177). Until then, what connects the account to other people waits
// (ConfirmEmailFirst); the API refuses it too.
import { useSession } from "@/hooks/useSession";

export function useNeedsEmail() {
    return useSession().user?.emailConfirmed === false;
}
