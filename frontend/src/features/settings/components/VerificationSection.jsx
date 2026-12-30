// "Verification" in Settings, Account, for professors (F14, T-JM-171): whether
// students and parents see them as verified, and the school's professor code.
import { useState } from "react";
import { BadgeCheckIcon } from "lucide-react";
import { NotVerifiedBadge } from "@/components/NotVerifiedBadge";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useApiAction } from "@/hooks/useApiAction";
import { useNeedsEmail } from "@/hooks/useNeedsEmail";
import { verifyProfessor } from "@/services/auth";

// user: the signed-in professor (GET /api/user).
export function VerificationSection({ user }) {
    const [code, setCode] = useState("");
    const needsEmail = useNeedsEmail();
    const verify = useApiAction(verifyProfessor);
    const error = verify.error?.fieldErrors.professorCode ?? verify.error?.message;

    async function handleSubmit(event) {
        event.preventDefault();
        if (verify.pending) return;
        const input = event.currentTarget.elements.namedItem("professorCode");
        const result = await verify.run(code.trim());
        if (!result.ok) input.focus();
    }

    return (
        <Card className="gap-0" role="region" aria-labelledby="verification-title">
            <CardContent className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 id="verification-title" className="m-0 type-section-title text-foreground">
                        Verification
                    </h3>
                    <div role="status">
                        {user.isVerified ? (
                            <Badge
                                variant="outline"
                                className="h-auto border-success/40 bg-card px-2.5 py-1 text-success"
                            >
                                <BadgeCheckIcon data-icon="inline-start" aria-hidden="true" />
                                Verified
                            </Badge>
                        ) : (
                            <NotVerifiedBadge />
                        )}
                    </div>
                </div>
                {!user.isVerified && (
                    <p className="m-0 type-small text-muted-foreground">
                        Students and parents see &quot;Not verified&quot; beside your name.
                    </p>
                )}
                {!user.isVerified && user.canVerify && needsEmail && (
                    <p className="m-0 type-small text-foreground">
                        To add your professor code, confirm your email first, at the top of this
                        page.
                    </p>
                )}
                {!user.isVerified && user.canVerify && !needsEmail && (
                    <form
                        onSubmit={handleSubmit}
                        noValidate
                        aria-labelledby="verification-title"
                        className="flex flex-col gap-4"
                    >
                        <Field data-invalid={Boolean(error)} className="max-w-sm gap-2">
                            <FieldLabel htmlFor="professor-code" className="text-foreground">
                                Professor code
                            </FieldLabel>
                            <Input
                                id="professor-code"
                                name="professorCode"
                                autoComplete="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                className="bg-card"
                                value={code}
                                aria-invalid={Boolean(error)}
                                aria-describedby={error ? "professor-code-error" : undefined}
                                onChange={(event) => {
                                    setCode(event.target.value);
                                    verify.clearError();
                                }}
                            />
                            {error && <FieldError id="professor-code-error">{error}</FieldError>}
                        </Field>
                        <ServerStartingNotice show={verify.isSlow} className="m-0 empty:-mt-4" />
                        <div>
                            <Button type="submit" disabled={verify.pending}>
                                {verify.pending && (
                                    <Spinner data-icon="inline-start" aria-hidden="true" />
                                )}
                                {verify.pending ? "Verifying…" : "Verify"}
                            </Button>
                        </div>
                    </form>
                )}
            </CardContent>
        </Card>
    );
}
