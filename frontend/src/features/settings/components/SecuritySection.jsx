// The Security section of Settings: password change with a simulated code,
// two-factor authentication and login sessions.
// All state and handlers stay in GlobalSettings (they live on when another
// section is open) and arrive as one `security` object. Known behaviour kept
// on purpose (docs/AUDIT.md):
// - B5: the 2FA "Turn off" confirmation and the current session's "Log Out"
//   confirmation share confirmCurrentLogout. That is why the 2FA one stays
//   inline: as a modal it would hide the shared state.
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from "@/components/ui/input-group";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemMedia,
    ItemTitle,
} from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { SettingsIcon } from "@/features/settings/components/SettingsIcon";
import { DANGER_BUTTON, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/features/settings/buttonStyles";
import { cn } from "@/lib/utils";

const PASSWORD_LABELS = {
    current: "Current Password",
    next: "New Password",
    confirm: "Confirm New Password",
};
const STRENGTH_FILL = ["", "bg-destructive", "bg-highlight-strong", "bg-success"];

const NOTE = "m-0 type-small text-muted-foreground";
const ERROR = "m-0 type-small text-destructive";
const SUBTITLE = "m-0 mb-1.5 type-card-title text-foreground";
const ROW =
    "w-full flex-nowrap rounded-none border-0 border-b border-solid border-border px-0 py-4 text-left first:pt-0 last:border-b-0 last:pb-0 hover:bg-muted/60";

// One row on the overview or the sessions list: a button with an icon, a
// title and a line under it, and an arrow.
function SecurityRow({ icon, title, description, badge, onClick }) {
    return (
        <Item render={<button type="button" />} className={ROW} onClick={onClick}>
            <ItemMedia>
                <SettingsIcon name={icon} />
            </ItemMedia>
            <ItemContent>
                <ItemTitle className="line-clamp-none text-foreground">{title}</ItemTitle>
                <ItemDescription>{description}</ItemDescription>
            </ItemContent>
            <ItemActions>
                {badge}
                <ChevronRightIcon aria-hidden="true" className="text-muted-foreground" />
            </ItemActions>
        </Item>
    );
}

export function SecuritySection({ security }) {
    const {
        profile,
        securityView,
        setSecurityView,
        passwordStep,
        passwordForm,
        setPasswordForm,
        passwordFieldErrors,
        setPasswordFieldErrors,
        visiblePasswords,
        togglePasswordVisibility,
        passwordRequirements,
        passwordStrength,
        securityError,
        setSecurityError,
        sessionDetails,
        setSessionDetails,
        confirmCurrentLogout,
        setConfirmCurrentLogout,
        confirmLogoutAll,
        setConfirmLogoutAll,
        beginPasswordFlow,
        continuePasswordChange,
        logoutSession,
        logoutAllOtherSessions,
        sessionsLoading,
        busy,
    } = security;

    return (
        <div className="flex flex-col">
            {securityView === "overview" && (
                <>
                    <SecurityRow
                        icon="security"
                        title="Password"
                        description="Change your password securely"
                        onClick={beginPasswordFlow}
                    />
                    <SecurityRow
                        icon="account"
                        title="Login Activity"
                        description="Review where your account is currently signed in"
                        onClick={() => setSecurityView("sessions")}
                    />
                </>
            )}

            {securityView !== "overview" && (
                <div className="flex flex-col gap-4">
                    <div>
                        <Button
                            variant="link"
                            className="h-auto px-0 text-primary tap:min-h-11"
                            onClick={() => {
                                setSecurityView("overview");
                                setSecurityError("");
                            }}
                        >
                            <ChevronLeftIcon data-icon="inline-start" aria-hidden="true" />
                            Security
                        </Button>
                    </div>

                    {securityView === "password" && (
                        <>
                            {passwordStep === "new" && (
                                <form
                                    className="flex max-w-xl flex-col gap-4"
                                    onSubmit={continuePasswordChange}
                                    noValidate
                                >
                                    <div className="flex items-center gap-3">
                                        <span
                                            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-solid border-border bg-muted text-primary"
                                            aria-hidden="true"
                                        >
                                            <SettingsIcon name="security" className="size-6" />
                                        </span>
                                        <div>
                                            <h3 className={SUBTITLE}>Change Password</h3>
                                            <p className={NOTE}>
                                                Update password for enhanced account security.
                                            </p>
                                        </div>
                                    </div>
                                    <Separator />
                                    {["current", "next", "confirm"].map((field) => (
                                        <Field
                                            key={field}
                                            data-invalid={Boolean(passwordFieldErrors[field])}
                                            className="gap-2"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <FieldLabel
                                                    htmlFor={`${field}-password`}
                                                    className="gap-0 text-foreground"
                                                >
                                                    {PASSWORD_LABELS[field]}
                                                    <span aria-hidden="true"> *</span>
                                                </FieldLabel>
                                                {field === "confirm" && passwordForm.confirm && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="font-normal text-muted-foreground"
                                                        onClick={() => {
                                                            setPasswordForm((prev) => ({
                                                                ...prev,
                                                                confirm: "",
                                                            }));
                                                            setPasswordFieldErrors((prev) => {
                                                                const nextErrors = {
                                                                    ...prev,
                                                                };
                                                                delete nextErrors.confirm;
                                                                return nextErrors;
                                                            });
                                                            setSecurityError("");
                                                        }}
                                                    >
                                                        Clear
                                                    </Button>
                                                )}
                                            </div>
                                            <InputGroup className="bg-card">
                                                <InputGroupInput
                                                    id={`${field}-password`}
                                                    type={
                                                        visiblePasswords[field]
                                                            ? "text"
                                                            : "password"
                                                    }
                                                    autoComplete={
                                                        field === "current"
                                                            ? "current-password"
                                                            : "new-password"
                                                    }
                                                    value={passwordForm[field]}
                                                    minLength={field === "next" ? 8 : undefined}
                                                    aria-invalid={Boolean(
                                                        passwordFieldErrors[field],
                                                    )}
                                                    aria-describedby={
                                                        passwordFieldErrors[field]
                                                            ? `${field}-password-error`
                                                            : undefined
                                                    }
                                                    onChange={(event) => {
                                                        setPasswordForm((prev) => ({
                                                            ...prev,
                                                            [field]: event.target.value,
                                                        }));
                                                        setPasswordFieldErrors((prev) => {
                                                            if (!prev[field]) return prev;
                                                            const nextErrors = { ...prev };
                                                            delete nextErrors[field];
                                                            return nextErrors;
                                                        });
                                                        setSecurityError("");
                                                    }}
                                                    required
                                                />
                                                <InputGroupAddon align="inline-end">
                                                    <InputGroupButton
                                                        className="relative type-small tap:after:absolute tap:after:inset-x-0 tap:after:-inset-y-2.75"
                                                        onClick={() =>
                                                            togglePasswordVisibility(field)
                                                        }
                                                    >
                                                        {visiblePasswords[field] ? "Hide" : "Show"}
                                                    </InputGroupButton>
                                                </InputGroupAddon>
                                            </InputGroup>
                                            {passwordFieldErrors[field] && (
                                                <span
                                                    className="type-small text-destructive"
                                                    id={`${field}-password-error`}
                                                    role="alert"
                                                >
                                                    {passwordFieldErrors[field]}
                                                </span>
                                            )}
                                        </Field>
                                    ))}
                                    <div className="flex flex-col gap-2" aria-live="polite">
                                        <div
                                            className="grid grid-cols-3 gap-1.5"
                                            role="img"
                                            aria-label={`Password requirements met: ${passwordStrength} of 3`}
                                        >
                                            {passwordRequirements.map(({ label }, index) => (
                                                <span
                                                    key={label}
                                                    className={cn(
                                                        "h-1.25 rounded-full bg-border",
                                                        index < passwordStrength &&
                                                            STRENGTH_FILL[passwordStrength],
                                                    )}
                                                />
                                            ))}
                                        </div>
                                        <p className={NOTE}>
                                            {passwordStrength === 3
                                                ? "Strong password."
                                                : "Weak password. Must contain:"}
                                        </p>
                                        <ul className="m-0 grid list-none gap-1.5 p-0 type-small text-muted-foreground">
                                            {passwordRequirements.map(({ label, met }) => (
                                                <li
                                                    key={label}
                                                    className={cn(
                                                        "flex items-center gap-2",
                                                        met && "text-success",
                                                    )}
                                                >
                                                    <span
                                                        aria-hidden="true"
                                                        className={cn(
                                                            "inline-grid size-4 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground",
                                                            met &&
                                                                "bg-success text-success-foreground",
                                                        )}
                                                    >
                                                        {met ? (
                                                            <CheckIcon className="size-3" />
                                                        ) : (
                                                            <XIcon className="size-3" />
                                                        )}
                                                    </span>
                                                    {label}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                    {securityError && (
                                        <p className={ERROR} role="alert">
                                            {securityError}
                                        </p>
                                    )}
                                    <div>
                                        <Button
                                            type="submit"
                                            className={PRIMARY_BUTTON}
                                            disabled={busy}
                                        >
                                            {busy ? "Changing password…" : "Change password"}
                                        </Button>
                                    </div>
                                </form>
                            )}

                            {passwordStep === "success" && (
                                <div className="flex max-w-xl flex-col items-start gap-3">
                                    <h3 className={SUBTITLE}>Password changed</h3>
                                    <p className={NOTE}>
                                        Your password was changed successfully. Your other sessions
                                        were signed out.
                                    </p>
                                    <Button
                                        className={PRIMARY_BUTTON}
                                        onClick={() => setSecurityView("overview")}
                                    >
                                        Done
                                    </Button>
                                </div>
                            )}
                        </>
                    )}

                    {securityView === "sessions" && (
                        <div className="flex flex-col">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h3 className={SUBTITLE}>Login Activity</h3>
                                    <p className={NOTE}>
                                        The browsers and devices signed in to your account.
                                    </p>
                                </div>
                                <Button
                                    variant="outline"
                                    className={SECONDARY_BUTTON}
                                    onClick={() => setConfirmLogoutAll(true)}
                                >
                                    Log Out All Other Sessions
                                </Button>
                            </div>
                            {profile.loginSessions.map((session) => (
                                <SecurityRow
                                    key={session.id}
                                    icon="account"
                                    title={
                                        <>
                                            {session.isCurrent
                                                ? "Current Session"
                                                : "Previous Session"}{" "}
                                            · {session.device} • {session.browser}
                                        </>
                                    }
                                    description={
                                        <>
                                            {session.location} · {session.lastActive}
                                        </>
                                    }
                                    badge={
                                        session.isActive && (
                                            <Badge
                                                variant="outline"
                                                className={cn(
                                                    "border-0",
                                                    session.isCurrent
                                                        ? "text-success"
                                                        : "text-muted-foreground",
                                                )}
                                            >
                                                {session.isCurrent ? "Active now" : "Active"}
                                            </Badge>
                                        )
                                    }
                                    onClick={() => setSessionDetails(session)}
                                />
                            ))}
                            {!profile.loginSessions.length && (
                                <p className={NOTE}>
                                    {sessionsLoading
                                        ? "Loading your sessions…"
                                        : "No session records are available."}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Session details. A click outside or Escape only closes it; the
                Close button also resets the shared confirmation (B5). */}
            {sessionDetails && (
                <Dialog
                    open
                    onOpenChange={(open) => {
                        if (!open) setSessionDetails(null);
                    }}
                >
                    <DialogContent showCloseButton={false} className="gap-4 p-6 sm:max-w-md">
                        <DialogTitle className="m-0 type-card-title text-foreground">
                            {sessionDetails.isCurrent ? "Current Session" : "Session Details"}
                        </DialogTitle>
                        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 type-small">
                            {[
                                ["Device", sessionDetails.device],
                                ["Browser", sessionDetails.browser],
                                ["Location", sessionDetails.location],
                                ["Last active", sessionDetails.lastActive],
                                ["Login date", sessionDetails.loginDate],
                            ].map(([term, value]) => (
                                <div key={term} className="contents">
                                    <dt className="text-muted-foreground">{term}</dt>
                                    <dd className="m-0 font-semibold text-foreground">{value}</dd>
                                </div>
                            ))}
                        </dl>
                        {sessionDetails.isCurrent && confirmCurrentLogout && (
                            <p className={ERROR}>
                                Logging out the current simulated session will end this prototype
                                session. Continue?
                            </p>
                        )}
                        <DialogFooter className="-mx-6 -mb-6 px-6">
                            <Button
                                variant="outline"

                                onClick={() => {
                                    setSessionDetails(null);
                                    setConfirmCurrentLogout(false);
                                }}
                            >
                                Close
                            </Button>
                            {sessionDetails.isCurrent ? (
                                confirmCurrentLogout ? (
                                    <Button
                                        className={DANGER_BUTTON}
                                        onClick={() => logoutSession(sessionDetails)}
                                    >
                                        Confirm Log Out
                                    </Button>
                                ) : (
                                    <Button
                                        className={DANGER_BUTTON}
                                        onClick={() => setConfirmCurrentLogout(true)}
                                    >
                                        Log Out
                                    </Button>
                                )
                            ) : (
                                sessionDetails.isActive && (
                                    <Button
                                        className={DANGER_BUTTON}
                                        onClick={() => logoutSession(sessionDetails)}
                                    >
                                        Log Out
                                    </Button>
                                )
                            )}
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}

            <AlertDialog open={confirmLogoutAll} onOpenChange={setConfirmLogoutAll}>
                <AlertDialogContent onOverlayClick={() => setConfirmLogoutAll(false)}>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Log Out All Other Sessions?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Other simulated active sessions will be marked as signed out. Your
                            current session will remain active.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className={DANGER_BUTTON}
                            onClick={logoutAllOtherSessions}
                        >
                            Log Out All Other Sessions
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
