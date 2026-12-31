// What an account sees on every address of its own until someone has agreed to the
// Privacy Notice for it (F31, spec/api.md §2, T-JM-128): the notice and the questions,
// the wait for a parent or guardian, or their refusal. Then its page opens. Meanwhile
// it can still download its data, be deleted and log out.
import { useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { ConsentNeeded } from "@/features/privacy/components/ConsentNeeded";
import { ConsentRefused } from "@/features/privacy/components/ConsentRefused";
import { ConsentWaiting } from "@/features/privacy/components/ConsentWaiting";
import { AccountActionsSection } from "@/features/settings/components/AccountActionsSection";
import { useAccountActions } from "@/features/settings/hooks/useAccountActions";
import { useStatusWrites } from "@/features/settings/hooks/useStatusWrites";

const NEEDED = { title: "Before you continue", Body: ConsentNeeded };
const SCREENS = {
    waiting: { title: "Waiting for your parent or guardian", Body: ConsentWaiting },
    refused: { title: "Your parent or guardian didn't agree", Body: ConsentRefused },
};

// user: the signed-in account, whose consent isn't "given".
export function ConsentFirst({ user }) {
    const { title, Body } = SCREENS[user.consent] ?? NEEDED;
    const titleRef = useRef(null);
    const focusTitle = () => titleRef.current?.focus();

    // An answer changes the screen under the keyboard's place: start at its top.
    const shownTitle = useRef(title);
    useEffect(() => {
        if (shownTitle.current === title) return;
        shownTitle.current = title;
        focusTitle();
    }, [title]);

    return (
        <main className="flex min-h-dvh flex-col items-center gap-5 bg-background p-4 md:justify-center md:p-6">
            <Card className="w-full max-w-xl">
                <CardContent className="flex flex-col gap-5">
                    <h1
                        ref={titleRef}
                        tabIndex={-1}
                        className="m-0 type-page-title text-foreground outline-none"
                    >
                        {title}
                    </h1>
                    <Body user={user} onChanged={focusTitle} />
                </CardContent>
            </Card>
            <YourAccount user={user} />
        </main>
    );
}

function YourAccount({ user }) {
    const writes = useStatusWrites();
    const actions = useAccountActions(writes);

    return (
        <Card role="region" aria-labelledby="your-account" className="w-full max-w-xl">
            <CardContent className="flex flex-col gap-4">
                <div>
                    <h2 id="your-account" className="m-0 type-section-title text-foreground">
                        Your account
                    </h2>
                    <p className="m-0 mt-1 type-small wrap-anywhere text-muted-foreground">
                        {user.email}
                    </p>
                </div>
                <AccountActionsSection
                    canDelete={user.role !== "professor"}
                    showLogoutConfirm={actions.showLogoutConfirm}
                    onLogout={() => actions.setShowLogoutConfirm(true)}
                    onCancelLogout={() => actions.setShowLogoutConfirm(false)}
                    onConfirmLogout={actions.confirmLogout}
                    onDownload={actions.downloadData}
                    busy={writes.busy}
                    showDeleteAccount={actions.showDeleteAccount}
                    onDeleteAccount={() => actions.setShowDeleteAccount(true)}
                    onCancelDelete={() => actions.setShowDeleteAccount(false)}
                    deletePassword={actions.deletePassword}
                    onDeletePasswordChange={actions.setDeletePassword}
                    deleteError={actions.deleteError}
                    onConfirmDelete={actions.confirmDeleteAccount}
                />
                <p role="status" className="m-0 type-small text-foreground empty:-mt-4">
                    {writes.statusMessage}
                </p>
            </CardContent>
        </Card>
    );
}
