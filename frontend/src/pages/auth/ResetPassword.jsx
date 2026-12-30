// The page a reset link opens (F1, T-JM-125): a new password for the link's account, then
// Log In. The link leaves the address at once and is kept only in memory, so nobody finds
// it in a shared computer's history; after a reload it has to be opened again.
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { AuthTextField } from "@/features/auth/components/AuthTextField";
import { PasswordField } from "@/features/auth/components/PasswordField";
import { PasswordRequirements } from "@/features/auth/components/PasswordRequirements";
import { getNewPasswordErrors } from "@/features/auth/lib/accounts";
import { readResetLink } from "@/features/auth/lib/resetLink";
import { useApiAction } from "@/hooks/useApiAction";
import { wakeHost } from "@/services/api";
import { resetPassword } from "@/services/auth";

export function ResetPassword() {
    const location = useLocation();
    const navigate = useNavigate();
    const titleRef = useRef(null);
    // hash: the address it was read from, so another link opened in this tab counts too.
    const [opened, setOpened] = useState(() => ({
        hash: location.hash,
        link: readResetLink(location.hash),
    }));
    const [isOver, setIsOver] = useState(false);
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [visible, setVisible] = useState({ password: false, confirmPassword: false });
    const [errors, setErrors] = useState({});
    const save = useApiAction(resetPassword);

    if (location.hash && location.hash !== opened.hash) {
        setOpened({ hash: location.hash, link: readResetLink(location.hash) });
        setIsOver(false);
    }
    useEffect(() => {
        if (location.hash) navigate(location.pathname, { replace: true });
    }, [location.hash, location.pathname, navigate]);

    useEffect(() => {
        wakeHost();
    }, []);
    useEffect(() => {
        if (isOver) titleRef.current?.focus();
    }, [isOver]);

    const { link } = opened;

    async function handleSubmit(event) {
        event.preventDefault();
        if (save.pending) return;
        const form = event.currentTarget;
        const show = (found) => {
            setErrors(found);
            form.elements.namedItem(Object.keys(found)[0])?.focus();
        };
        const found = getNewPasswordErrors(password, confirmPassword);
        if (Object.keys(found).length) return show(found);
        setErrors({});

        const result = await save.run({ ...link, password, passwordConfirmation: confirmPassword });
        if (result.ok) {
            navigate("/", { replace: true, state: { passwordSaved: true, email: link.email } });
            return;
        }
        const refused = result.error?.fieldErrors ?? {};
        if (refused.token || refused.email) setIsOver(true);
        else if (refused.password) show({ password: refused.password });
        else if (refused.passwordConfirmation) {
            show({ confirmPassword: refused.passwordConfirmation });
        }
    }

    const toggle = (field) => () =>
        setVisible((previous) => ({ ...previous, [field]: !previous[field] }));
    const failure =
        save.error && Object.keys(save.error.fieldErrors).length === 0 ? save.error.message : "";

    return (
        <main className="flex min-h-dvh items-start justify-center bg-background p-6 md:items-center">
            <Card className="w-full max-w-md">
                <CardContent className="flex flex-col gap-5">
                    <h1
                        ref={titleRef}
                        tabIndex={-1}
                        className="m-0 type-page-title text-foreground outline-none"
                    >
                        Choose a new password
                    </h1>
                    {!link || isOver ? (
                        <>
                            <p className="m-0 type-body text-foreground">
                                This link has expired or was already used.
                            </p>
                            <div>
                                <Button
                                    type="button"
                                    onClick={() =>
                                        navigate("/", {
                                            state: {
                                                forgotPassword: true,
                                                email: link?.email ?? "",
                                            },
                                        })
                                    }
                                >
                                    Send a new link
                                </Button>
                            </div>
                        </>
                    ) : (
                        <form onSubmit={handleSubmit} noValidate>
                            <AuthTextField
                                id="identifier"
                                label="Email"
                                type="email"
                                value={link.email}
                                autoComplete="username"
                                readOnly
                            />
                            <PasswordField
                                id="password"
                                label="New password"
                                value={password}
                                isNew
                                onChange={(event) => {
                                    setPassword(event.target.value);
                                    setErrors({});
                                }}
                                visible={visible.password}
                                onToggle={toggle("password")}
                                error={errors.password}
                            />
                            <PasswordField
                                id="confirmPassword"
                                label="Confirm new password"
                                value={confirmPassword}
                                isNew
                                onChange={(event) => {
                                    setConfirmPassword(event.target.value);
                                    setErrors((previous) => ({
                                        ...previous,
                                        confirmPassword: undefined,
                                    }));
                                }}
                                visible={visible.confirmPassword}
                                onToggle={toggle("confirmPassword")}
                                error={errors.confirmPassword}
                            />
                            <PasswordRequirements
                                password={password}
                                showMissing={Boolean(errors.password)}
                            />
                            {failure && (
                                <Alert variant="destructive" className="mt-4">
                                    <AlertDescription className="text-destructive">
                                        {failure}
                                    </AlertDescription>
                                </Alert>
                            )}
                            <Button
                                type="submit"
                                size="lg"
                                className="mt-4 w-full"
                                disabled={save.pending}
                            >
                                {save.pending && (
                                    <Spinner data-icon="inline-start" aria-hidden="true" />
                                )}
                                {save.pending ? "Saving…" : "Save new password"}
                            </Button>
                            <ServerStartingNotice
                                show={save.isSlow}
                                className="m-0 mt-2 text-center"
                            />
                        </form>
                    )}
                </CardContent>
            </Card>
        </main>
    );
}
