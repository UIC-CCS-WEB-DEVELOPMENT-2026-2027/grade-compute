// Registering, first the email (F1, T-JM-177): a code goes to it, or the step
// is skipped and the email confirmed later.
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { AuthTextField } from "./AuthTextField";

// email, error, onChange(event): the field. message: a failure that isn't about it.
export function RegisterEmailStep({
    email,
    error,
    onChange,
    message,
    onSubmit,
    onSkip,
    pending,
    isSlow,
}) {
    return (
        <form
            onSubmit={onSubmit}
            noValidate
            className="animate-auth-content-enter animate-delay-50 motion-reduce:animate-auth-fade-in"
        >
            <AuthTextField
                id="identifier"
                label="Email"
                hint="We'll send a 6-digit code to it, to check that it's yours."
                error={error}
                type="email"
                value={email}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                onChange={onChange}
                placeholder="you@university.edu"
            />
            {message && (
                <Alert variant="destructive" className="mt-2">
                    <AlertDescription className="text-destructive">{message}</AlertDescription>
                </Alert>
            )}
            <Button type="submit" size="lg" className="mt-4 w-full" disabled={pending}>
                {pending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                {pending ? "Sending…" : "Send code"}
            </Button>
            <ServerStartingNotice show={isSlow} className="m-0 mt-2 text-center" />
            <SkipEmailCode onSkip={onSkip} disabled={pending} className="mt-2 w-full" />
            <p className="m-0 mt-1 text-center type-small text-muted-foreground">
                Joining classes and linking with other people wait until you confirm it.
            </p>
        </form>
    );
}

export function SkipEmailCode({ onSkip, disabled, className }) {
    return (
        <Button
            type="button"
            variant="ghost"
            className={className}
            disabled={disabled}
            onClick={onSkip}
        >
            Skip for now
        </Button>
    );
}
