import { Link } from "react-router-dom";
import { ConfirmEmailFirst } from "@/components/ConfirmEmailFirst";
import { LoadError } from "@/components/LoadError";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Skeleton } from "@/components/ui/skeleton";
import { BackLink } from "@/components/BackLink";
import { PageHeading } from "@/components/layout/PageHeading";
import { PageShell } from "@/components/layout/PageShell";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PrivacySection } from "@/features/privacy/components/PrivacySection";
import { AccountActionsSection } from "@/features/settings/components/AccountActionsSection";
import { AccountSection } from "@/features/settings/components/AccountSection";
import { ChangeNameDialog } from "@/features/settings/components/ChangeNameDialog";
import { SecuritySection } from "@/features/settings/components/SecuritySection";
import { SettingsIcon } from "@/features/settings/components/SettingsIcon";
import { DisplaySection } from "@/features/settings/components/DisplaySection";
import { GuardiansSection } from "@/features/settings/components/GuardiansSection";
import { NotificationsSection } from "@/features/settings/components/NotificationsSection";
import { ProfileSection } from "@/features/settings/components/ProfileSection";
import { VerificationSection } from "@/features/settings/components/VerificationSection";
import { useGlobalSettings } from "@/features/settings/hooks/useGlobalSettings";
import { useCanSendEmails } from "@/hooks/useCanSendEmails";
import { useSession } from "@/hooks/useSession";
import { homeFor } from "@/app/roles";
import { cn } from "@/lib/utils";

const SECTIONS = [
    {
        label: "Profile",
        icon: "profile",
        description: "Read-only details for your academic identity.",
    },
    {
        label: "Account",
        icon: "account",
        description: "Manage your personal account information and profile picture settings.",
    },
    {
        label: "Security",
        icon: "security",
        description: "Protect your account with password and session controls.",
    },
    {
        label: "Notifications",
        icon: "notifications",
        description: "Choose which emails you get.",
    },
    {
        label: "Display",
        icon: "display",
        description: "Choose how text looks on every screen.",
    },
    {
        label: "Account Actions",
        icon: "actions",
        description: "Review account data and take higher-risk actions carefully.",
    },
];

export function GlobalSettings() {
    const { user } = useSession();
    // Only a parent gets emails about grades, and only where the site can send them.
    const canSendEmails = useCanSendEmails({ enabled: user?.role === "parent" });
    const sections = SECTIONS.filter(
        ({ label }) => label !== "Notifications" || canSendEmails === true,
    );
    const {
        loading,
        isSlow,
        loadError,
        reload,
        busy,
        downloadData,
        downloadGrades,
        showDeleteAccount,
        setShowDeleteAccount,
        deletePassword,
        setDeletePassword,
        deleteError,
        confirmDeleteAccount,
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
        weeklyEmail,
        toggleWeeklyEmail,
        easierReading,
        toggleEasierReading,
        simpleView,
        toggleSimpleView,
        showLogoutConfirm,
        setShowLogoutConfirm,
        confirmLogout,
        security,
        statusMessage,
    } = useGlobalSettings();

    const renderSectionContent = () => {
        if (loading) {
            return (
                <div className="flex flex-col gap-4" aria-busy="true">
                    <span role="status" className="sr-only">
                        Loading your settings…
                    </span>
                    <ServerStartingNotice show={isSlow} className="m-0" />
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                </div>
            );
        }
        if (loadError) {
            return <LoadError what="Your settings" error={loadError} onRetry={reload} />;
        }
        switch (activeSection) {
            case "Profile":
                return (
                    <ProfileSection
                        profile={profile}
                        initials={profileInitials}
                        role={user?.role}
                    />
                );
            case "Account":
                return (
                    <AccountSection
                        role={user?.role}
                        profile={profile}
                        initials={profileInitials}
                        selectedImage={selectedImage}
                        isEditing={isAccountEditing}
                        onFieldChange={handleAccountInput}
                        onImageSelect={handleImageSelect}
                        onSavePhoto={saveProfilePicture}
                        onSave={saveAccountChanges}
                        onEditAgain={() => setIsAccountEditing(true)}
                    />
                );
            case "Security":
                return <SecuritySection security={security} />;
            case "Notifications":
                return (
                    <NotificationsSection weeklyEmail={weeklyEmail} onToggle={toggleWeeklyEmail} />
                );
            case "Display":
                return (
                    <DisplaySection
                        easierReading={easierReading}
                        onToggleEasierReading={toggleEasierReading}
                        hasSimpleView={user?.role === "student"}
                        simpleView={simpleView}
                        onToggleSimpleView={toggleSimpleView}
                    />
                );
            case "Account Actions":
                return (
                    <AccountActionsSection
                        canDelete={["student", "parent"].includes(user?.role)}
                        showLogoutConfirm={showLogoutConfirm}
                        onLogout={() => setShowLogoutConfirm(true)}
                        onCancelLogout={() => setShowLogoutConfirm(false)}
                        onConfirmLogout={confirmLogout}
                        onDownload={downloadData}
                        onDownloadGrades={user?.role === "student" ? downloadGrades : undefined}
                        busy={busy}
                        showDeleteAccount={showDeleteAccount}
                        onDeleteAccount={() => setShowDeleteAccount(true)}
                        onCancelDelete={() => setShowDeleteAccount(false)}
                        deletePassword={deletePassword}
                        onDeletePasswordChange={setDeletePassword}
                        deleteError={deleteError}
                        onConfirmDelete={confirmDeleteAccount}
                    />
                );
            default:
                return null;
        }
    };

    const section = SECTIONS.find((item) => item.label === activeSection);

    return (
        <PageShell>
            <div className="flex flex-col gap-6">
                <div>
                    <BackLink to={homeFor(user)}>Back</BackLink>
                </div>

                <PageHeading
                    eyebrow="YOUR ACCOUNT"
                    title="Settings"
                    actions={
                        <Link
                            to="/help"
                            className={cn(buttonVariants({ variant: "outline" }), "no-underline")}
                        >
                            <span
                                className="inline-grid size-4.5 place-items-center rounded-full border border-solid border-current type-caption"
                                aria-hidden="true"
                            >
                                ?
                            </span>
                            Help &amp; Resources
                        </Link>
                    }
                />

                {/* The sections in a list beside the open one; in a grid above
                    it where there's no room beside. */}
                <Tabs
                    orientation="vertical"
                    value={activeSection}
                    onValueChange={chooseSection}
                    className="@container flex-col gap-5 xl:flex-row xl:items-start"
                >
                    <TabsList
                        aria-label="Global settings navigation"
                        className="grid w-full grid-cols-1 items-stretch gap-1 rounded-xl border border-border bg-card p-3 shadow-card @xs:grid-cols-2 @lg:grid-cols-3 reading-easier:@max-sm:grid-cols-1 simple-view:@max-sm:grid-cols-1 xl:sticky xl:top-5 xl:flex xl:w-60 xl:shrink-0"
                    >
                        {sections.map(({ label, icon }) => (
                            <TabsTrigger
                                key={label}
                                value={label}
                                className="h-control flex-none gap-2 rounded-lg px-2.5 group-data-[variant=default]/tabs-list:data-active:shadow-none after:hidden hover:bg-muted data-active:bg-secondary"
                            >
                                <SettingsIcon name={icon} />
                                {label}
                            </TabsTrigger>
                        ))}
                    </TabsList>

                    <TabsContent
                        value={activeSection}
                        className="flex w-full min-w-0 flex-col gap-5 rounded-xl type-body"
                    >
                        {activeSection === "Account" && <ConfirmEmailFirst />}
                        <Card className="gap-0 type-body">
                            <CardContent className="flex flex-col">
                                <header className="mb-5 border-0 border-b border-solid border-border pb-4">
                                    <h2 className="m-0 type-section-title text-foreground">
                                        {section.label}
                                    </h2>
                                    <p className="m-0 mt-1 type-small text-muted-foreground">
                                        {section.description}
                                    </p>
                                </header>

                                {renderSectionContent()}

                                {statusMessage && (
                                    <div
                                        role="status"
                                        className="mt-5 rounded-lg border border-primary/20 bg-secondary px-4 py-3 type-small font-semibold text-primary"
                                    >
                                        {statusMessage}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                        {activeSection === "Account" &&
                            user?.role === "student" &&
                            !loading &&
                            !loadError && <GuardiansSection opensHere={opensAtParents} />}
                        {activeSection === "Account" &&
                            user?.isVerified !== undefined &&
                            !loading &&
                            !loadError && <VerificationSection user={user} />}
                        {activeSection === "Account" && user && !loading && !loadError && (
                            <PrivacySection user={user} />
                        )}
                        <ChangeNameDialog
                            open={asksAboutName}
                            onKeep={keepName}
                            onChange={() => saveAccountChanges({ hasAgreed: true })}
                            onClose={() => setAsksAboutName(false)}
                        />
                    </TabsContent>
                </Tabs>
            </div>
        </PageShell>
    );
}
