// What a professor sees while their account waits for an administrator's
// approval (SPEC.md §6, spec/roles/professor.md §1, T-JM-62): only that
// message and Log Out, on every address, with no sidebar.
import { useNavigate } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { signOut } from "@/services/auth";

export function PendingApproval() {
    const navigate = useNavigate();

    return (
        <main className="flex min-h-dvh bg-background p-6">
            <EmptyState
                className="border-0"
                title={
                    <h1 className="m-0 type-page-title text-foreground">Waiting for approval</h1>
                }
                description="Your professor account is waiting for an administrator's approval."
                actions={
                    <Button type="button" onClick={() => signOut().then(() => navigate("/"))}>
                        Log Out
                    </Button>
                }
            />
        </main>
    );
}
