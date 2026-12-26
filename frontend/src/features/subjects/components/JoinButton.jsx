// "Join class" under a FoundClass, or "Link and join" when a subject of the
// student's own is linked to it. Simple view (F29) has its own words and icon.
import { CheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useSimpleView } from "@/hooks/useSimpleView";

// joining: useJoinClass.
export function JoinButton({ joining }) {
    const isSimple = useSimpleView();
    const label = joining.links ? "Link and join" : isSimple ? "Join" : "Join class";
    return (
        <Button type="button" onClick={joining.join} disabled={joining.pending}>
            {joining.isJoining && <Spinner data-icon="inline-start" aria-hidden="true" />}
            {isSimple && !joining.isJoining && (
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {joining.isJoining ? "Joining…" : label}
        </Button>
    );
}
