// The Account Actions section of Settings: download everything the account
// owns (GET /api/user/export), download a student's grades (T-3), delete the account after typing the password
// (DELETE /api/user), and log out. The confirmation state stays in
// GlobalSettings.
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { DANGER_BUTTON, SECONDARY_BUTTON } from "@/features/settings/buttonStyles";
import { cn } from "@/lib/utils";
import { SettingText } from "./SettingText";

const ROW =
    "flex items-center justify-between gap-4 border-0 border-b border-solid border-border py-4 first:pt-0 last:border-b-0 last:pb-0 max-sm:gap-3";

// showLogoutConfirm: the "Are you sure?" panel is open.
// onLogout(), onCancelLogout(), onConfirmLogout(): the GlobalSettings handlers.
// onDownload(): saves the account's data. onDownloadGrades(): saves the student's
// grades; without it that row isn't shown. busy: a request is on its way.
// showDeleteAccount, deletePassword, deleteError and the on…Delete handlers:
// the "Delete my account" panel, which needs the current password. canDelete:
// students and parents can delete their own account; professors can't
// (spec/api.md §5.2, T-JM-62).
export function AccountActionsSection({
    canDelete = true,
    showLogoutConfirm,
    onLogout,
    onCancelLogout,
    onConfirmLogout,
    onDownload,
    onDownloadGrades,
    busy,
    showDeleteAccount,
    onDeleteAccount,
    onCancelDelete,
    deletePassword,
    onDeletePasswordChange,
    deleteError,
    onConfirmDelete,
}) {
    return (
        <div className="flex flex-col">
            <div className={ROW}>
                <SettingText
                    title="Download account data"
                    description="Save everything your account holds as a JSON file."
                />
                <Button
                    variant="outline"
                    className="shrink-0 max-sm:w-29"
                    disabled={busy}
                    onClick={onDownload}
                >
                    Download
                </Button>
            </div>
            {onDownloadGrades && (
                <div className={ROW}>
                    <SettingText
                        title="Download your grades"
                        description="Save your scores and grades from every semester as a CSV file, for Excel or Google Sheets."
                    />
                    <Button
                        variant="outline"
                        className="shrink-0 max-sm:w-29"
                        aria-label="Download your grades"
                        disabled={busy}
                        onClick={onDownloadGrades}
                    >
                        Download
                    </Button>
                </div>
            )}
            {canDelete && (
                <>
                    <div className={ROW}>
                        <SettingText
                            title="Delete my account"
                            description="Delete your account and everything it holds. This can't be undone."
                        />
                        <Button
                            variant="destructive"
                            className="shrink-0 max-sm:w-29"
                            onClick={onDeleteAccount}
                        >
                            Delete
                        </Button>
                    </div>
                    {showDeleteAccount && (
                        <div className="my-4 flex flex-col gap-3.5 rounded-lg border border-border bg-muted p-4">
                            <Field data-invalid={Boolean(deleteError)} className="gap-2">
                                <FieldLabel htmlFor="delete-account-password">
                                    Type your password to delete your account
                                </FieldLabel>
                                <Input
                                    id="delete-account-password"
                                    type="password"
                                    autoComplete="current-password"
                                    value={deletePassword}
                                    onChange={(event) => onDeletePasswordChange(event.target.value)}
                                    aria-invalid={Boolean(deleteError)}
                                    className="bg-card"
                                />
                                {deleteError && <FieldError>{deleteError}</FieldError>}
                            </Field>
                            <div className="flex justify-end gap-3 max-lg:justify-start max-sm:flex-col-reverse">
                                <Button
                                    variant="outline"
                                    className={SECONDARY_BUTTON}
                                    onClick={onCancelDelete}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    className={cn("max-sm:w-full", DANGER_BUTTON)}
                                    disabled={busy}
                                    onClick={onConfirmDelete}
                                >
                                    {busy ? "Deleting…" : "Delete my account"}
                                </Button>
                            </div>
                        </div>
                    )}
                </>
            )}

            <div className={ROW}>
                <SettingText title="Log out" description="Sign out of your CompUGrade account." />
                <Button className="shrink-0 max-sm:w-29" onClick={onLogout}>
                    Log Out
                </Button>
            </div>

            {showLogoutConfirm && (
                <div className="mt-4 rounded-lg border border-border bg-muted p-4">
                    <p className="m-0 mb-3.5 type-small text-muted-foreground">
                        Are you sure you want to log out?
                    </p>
                    <div className="flex justify-end gap-3 max-lg:justify-start max-sm:flex-col-reverse">
                        <Button
                            variant="outline"
                            className={SECONDARY_BUTTON}
                            onClick={onCancelLogout}
                        >
                            Cancel
                        </Button>
                        <Button
                            className={cn("max-sm:w-full", DANGER_BUTTON)}
                            onClick={onConfirmLogout}
                        >
                            Log Out
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
