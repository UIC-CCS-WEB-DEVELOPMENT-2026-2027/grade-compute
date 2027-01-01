import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmailCodeForm } from "@/components/EmailCodeForm";
import { RadioChoice } from "@/components/RadioChoice";
import { ServerStartingNotice } from "@/components/ServerStartingNotice";
import { AuthTextField } from "@/features/auth/components/AuthTextField";
import { ForgotPassword } from "@/features/auth/components/ForgotPassword";
import { PasswordField } from "@/features/auth/components/PasswordField";
import { PasswordRequirements } from "@/features/auth/components/PasswordRequirements";
import { ACCOUNT_ROLES, VIEW_CHOICES } from "@/features/auth/lib/accounts";
import { wakeHost } from "@/services/api";
import documentIcon from "@/assets/document-icon.svg";
import sparkle from "@/assets/decorative-sparkle.svg";
import sparkleSmall from "@/assets/decorative-sparkle-small.svg";
import sparkleTiny from "@/assets/decorative-sparkle-tiny.svg";
import { cn } from "@/lib/utils";
import { RegisterEmailStep, SkipEmailCode } from "@/features/auth/components/RegisterEmailStep";
import { TryItHero } from "@/features/auth/components/TryItHero";
import { ViewPicture } from "@/features/auth/components/ViewPicture";
import { ViewPreview } from "@/features/auth/components/ViewPreview";
import { useAuthForm } from "@/features/auth/hooks/useAuthForm";
import { ConsentFields } from "@/features/privacy/components/ConsentFields";

const ROLE_LABELS = { student: "Student", professor: "Professor", parent: "Parent" };

// A view to choose (F29). Below lg it has its own picture and line; from lg the
// preview beside the form shows both, and the line is only for screen readers.
function ViewChoice({ value, label, line }) {
    return (
        <RadioChoice className="max-lg:flex-col max-lg:items-stretch max-lg:justify-start max-lg:p-2.5">
            <ViewPicture view={value} className="lg:hidden" />
            <span className="flex items-center gap-2">
                <RadioGroupItem
                    value={value}
                    aria-labelledby={`view-${value}`}
                    aria-describedby={`view-${value}-line`}
                />
                <span id={`view-${value}`}>{label}</span>
            </span>
            <span
                id={`view-${value}-line`}
                className="type-small font-normal text-muted-foreground lg:hidden"
            >
                {line}
            </span>
        </RadioChoice>
    );
}

export function LoginRegister() {
    const {
        activeTab,
        fullName,
        setFullName,
        registrationRole,
        setRegistrationRole,
        registrationView,
        setRegistrationView,
        asksProfessorCode,
        professorCode,
        setProfessorCode,
        consent,
        changeConsent,
        canAskParent,
        identifier,
        setIdentifier,
        password,
        setPassword,
        confirmPassword,
        setConfirmPassword,
        showPassword,
        setShowPassword,
        showConfirmPassword,
        setShowConfirmPassword,
        errorMessage,
        setErrorMessage,
        fieldErrors,
        showPasswordHints,
        isRegister,
        step,
        titleRef,
        isEmailConfirmed,
        waitsWithProfessorCode,
        skipEmailCode,
        changeEmail,
        emailCode,
        isForgotten,
        openForgotten,
        closeForgotten,
        passwordSaved,
        changeAuthMode,
        clearFieldError,
        handleSubmit,
        pending,
        isSlow,
    } = useAuthForm();

    const changeIdentifier = (event) => {
        setIdentifier(event.target.value);
        clearFieldError("identifier");
    };

    const asksView = isRegister && step === "details" && registrationRole === "student";

    // A sleeping host starts waking while the user types (spec/api.md §6).
    useEffect(() => {
        wakeHost();
    }, []);
    return (
        <main className="flex min-h-svh flex-col bg-card font-sans text-foreground lg:grid lg:grid-cols-12">
            <section
                className="relative isolate flex min-w-0 flex-col bg-highlight px-6 py-3 max-md:min-h-20 md:overflow-hidden lg:col-span-7 md:px-7 md:py-6 xl:px-11"
                aria-label="About CompUGrade"
            >
                <header className="flex w-fit shrink-0 animate-auth-enter items-center gap-1.5 motion-reduce:animate-auth-fade-in">
                    <span className="auth-brand-icon">
                        <img src={documentIcon} alt="" />
                    </span>
                    <strong className="auth-brand-name">
                        CompUGrade
                        <span className="auth-brand-dot" aria-hidden="true">
                            .
                        </span>
                    </strong>
                </header>
                <div className="relative z-10 mt-10 mb-10 ml-5 max-w-140 animate-auth-enter animate-delay-80 motion-reduce:animate-auth-fade-in max-md:hidden xl:ml-22">
                    <p className="m-0 type-caption tracking-wider text-muted-foreground">
                        A CLEARER PATH TO HIGH POTENTIAL
                    </p>
                    <h1 className="m-0 type-display tracking-tight text-foreground">
                        Calculate grades and achieve
                        <br className="max-xl:hidden" /> grade targets
                    </h1>
                    <div className="mt-2.5 flex flex-wrap gap-2 type-small text-muted-foreground xl:gap-3">
                        <span>• Track your progress</span>
                        <span>• Simulate your targets</span>
                        <span>• Learn with confidence</span>
                    </div>
                    <TryItHero className={asksView && "lg:hidden"} />
                    {asksView && <ViewPreview view={registrationView} className="max-lg:hidden" />}
                </div>
                {[
                    [sparkle, "top-3/5 left-1/7"],
                    [sparkleSmall, "top-3/8 right-1/5 animate-delay-350"],
                    [sparkleTiny, "top-2/3 right-1/6 animate-delay-700"],
                    [sparkleSmall, "top-3/4 left-3/16 animate-delay-1050"],
                ].map(([src, place]) => (
                    <img
                        key={place}
                        className={cn(
                            "pointer-events-none absolute animate-auth-sparkle motion-reduce:animate-none max-lg:hidden",
                            place,
                        )}
                        src={src}
                        alt=""
                    />
                ))}
                <p className="mt-2 type-caption text-muted-foreground md:hidden">
                    YOUR ACADEMIC GUIDE
                </p>
                <p className="m-0 mt-auto type-caption tracking-wide text-muted-foreground max-md:hidden">
                    MADE FOR STUDENTS. BUILT WITH PROFESSORS.
                </p>
            </section>
            <section
                className="relative flex min-w-0 flex-1 flex-col bg-card px-6 pt-3 pb-2.5 lg:col-span-5 lg:px-2 lg:pt-3.5"
                aria-labelledby="auth-title"
            >
                <p className="m-0 type-caption text-muted-foreground max-md:hidden">
                    YOUR ACADEMIC GUIDE
                </p>
                <Tabs
                    value={activeTab}
                    onValueChange={changeAuthMode}
                    className="relative mx-auto mb-4 w-full max-w-110 shrink-0 animate-auth-enter animate-delay-120 gap-0 motion-reduce:animate-none lg:my-auto lg:px-4 lg:py-4"
                >
                    <TabsList
                        variant="line"
                        aria-label="Account access"
                        className="h-auto w-full gap-0 rounded-none border-b border-border p-0 group-data-horizontal/tabs:h-auto"
                    >
                        {[
                            ["login", "Log In"],
                            ["register", "Create Account"],
                        ].map(([value, label]) => (
                            <TabsTrigger
                                key={value}
                                value={value}
                                className="h-11 flex-1 rounded-none border-0 px-0 py-0 type-body font-semibold text-muted-foreground group-data-horizontal/tabs:after:-bottom-px after:bg-primary data-active:text-primary"
                            >
                                {label}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                    <TabsContent value={activeTab} className="flex-none type-body">
                        {isForgotten ? (
                            <ForgotPassword initialEmail={identifier} onBack={closeForgotten} />
                        ) : (
                            <>
                                <div
                                    className={cn(
                                        "animate-auth-content-enter motion-reduce:animate-auth-fade-in",
                                        isRegister ? "my-5" : "my-6",
                                    )}
                                    key={`intro-${activeTab}`}
                                >
                                    <p className="m-0 mb-0.5 type-caption text-primary">
                                        {isRegister
                                            ? "YOUR NEXT CHAPTER STARTS HERE"
                                            : "GOOD TO SEE YOU AGAIN"}
                                    </p>
                                    <h2
                                        id="auth-title"
                                        ref={titleRef}
                                        tabIndex={-1}
                                        className="m-0 type-page-title text-foreground outline-none"
                                    >
                                        {step === "code"
                                            ? "Check your email."
                                            : isRegister
                                              ? "Create your account."
                                              : "Welcome back."}
                                    </h2>
                                    <p className="mt-1.5 type-small text-muted-foreground">
                                        {isRegister
                                            ? "Set your goals. Build a stronger semester."
                                            : "Your grades, goals, and next steps are waiting."}
                                    </p>
                                </div>
                                {passwordSaved && (
                                    <Alert role="status" className="mb-4">
                                        <AlertDescription className="text-foreground">
                                            Your password is changed. Log in with your new password.
                                        </AlertDescription>
                                    </Alert>
                                )}
                                {step === "email" && (
                                    <RegisterEmailStep
                                        email={identifier}
                                        error={fieldErrors.identifier}
                                        onChange={changeIdentifier}
                                        message={errorMessage}
                                        onSubmit={handleSubmit}
                                        onSkip={skipEmailCode}
                                        pending={pending}
                                        isSlow={isSlow}
                                    />
                                )}
                                {step === "code" && (
                                    <EmailCodeForm {...emailCode}>
                                        <Button type="button" variant="link" onClick={changeEmail}>
                                            Use another email
                                        </Button>
                                        <SkipEmailCode onSkip={skipEmailCode} />
                                    </EmailCodeForm>
                                )}
                                {(step === "login" || step === "details") && (
                                    <form
                                        key={activeTab}
                                        onSubmit={handleSubmit}
                                        noValidate
                                        className="animate-auth-content-enter animate-delay-50 motion-reduce:animate-auth-fade-in"
                                    >
                                        {isRegister && (
                                            <RadioGroup
                                                name="role"
                                                aria-label="Account type"
                                                value={registrationRole}
                                                onValueChange={(role) => {
                                                    setRegistrationRole(role);
                                                    setErrorMessage("");
                                                }}
                                                className="mb-4 flex flex-wrap gap-2"
                                            >
                                                {ACCOUNT_ROLES.map((role) => (
                                                    <RadioChoice key={role} className="min-w-fit">
                                                        <RadioGroupItem value={role} />
                                                        {ROLE_LABELS[role]}
                                                    </RadioChoice>
                                                ))}
                                            </RadioGroup>
                                        )}
                                        {asksView && (
                                            <div className="mb-4 flex flex-col gap-1.5">
                                                <p
                                                    id="view-question"
                                                    className="m-0 type-small font-semibold text-foreground"
                                                >
                                                    How should your screens look?
                                                </p>
                                                <RadioGroup
                                                    name="view"
                                                    aria-labelledby="view-question"
                                                    aria-describedby="view-hint"
                                                    value={registrationView}
                                                    onValueChange={setRegistrationView}
                                                    className="grid-cols-2"
                                                >
                                                    {VIEW_CHOICES.map((choice) => (
                                                        <ViewChoice
                                                            key={choice.value}
                                                            {...choice}
                                                        />
                                                    ))}
                                                </RadioGroup>
                                                <p
                                                    id="view-hint"
                                                    className="m-0 type-small text-muted-foreground"
                                                >
                                                    You can change this anytime in Settings.
                                                </p>
                                            </div>
                                        )}
                                        <div
                                            className={
                                                isRegister ? "grid-cols-2 gap-3 md:grid" : undefined
                                            }
                                        >
                                            {isRegister && (
                                                <AuthTextField
                                                    id="fullName"
                                                    label="Full name"
                                                    error={fieldErrors.fullName}
                                                    value={fullName}
                                                    autoComplete="name"
                                                    maxLength={100}
                                                    onChange={(event) => {
                                                        setFullName(event.target.value);
                                                        clearFieldError("fullName");
                                                    }}
                                                    placeholder="Your full name"
                                                />
                                            )}
                                            <AuthTextField
                                                id="identifier"
                                                label="Email"
                                                error={fieldErrors.identifier}
                                                type="email"
                                                value={identifier}
                                                autoComplete="username"
                                                autoCapitalize="none"
                                                spellCheck={false}
                                                readOnly={isEmailConfirmed}
                                                hint={isEmailConfirmed ? "✓ Confirmed" : undefined}
                                                onChange={changeIdentifier}
                                                placeholder="you@university.edu"
                                            />
                                        </div>
                                        <PasswordField
                                            id="password"
                                            label="Password"
                                            value={password}
                                            isNew={isRegister}
                                            onChange={(event) => {
                                                setPassword(event.target.value);
                                                clearFieldError("password");
                                                clearFieldError("confirmPassword");
                                            }}
                                            visible={showPassword}
                                            onToggle={() => setShowPassword((value) => !value)}
                                            error={fieldErrors.password}
                                        />
                                        {!isRegister && (
                                            <Button
                                                type="button"
                                                variant="link"
                                                className="relative -mt-3 mb-3 h-auto p-0 type-small font-normal tap:after:absolute tap:after:-inset-x-1 tap:after:-inset-y-3"
                                                onClick={openForgotten}
                                            >
                                                Forgot password?
                                            </Button>
                                        )}
                                        {isRegister && (
                                            <PasswordField
                                                id="confirmPassword"
                                                label="Confirm password"
                                                value={confirmPassword}
                                                isNew
                                                onChange={(event) => {
                                                    setConfirmPassword(event.target.value);
                                                    clearFieldError("confirmPassword");
                                                }}
                                                visible={showConfirmPassword}
                                                onToggle={() =>
                                                    setShowConfirmPassword((value) => !value)
                                                }
                                                error={fieldErrors.confirmPassword}
                                            />
                                        )}
                                        {waitsWithProfessorCode && (
                                            <p className="m-0 mb-4 type-small text-muted-foreground">
                                                Have a professor code from your school? Confirm your
                                                email, then add the code in Settings.
                                            </p>
                                        )}
                                        {asksProfessorCode && (
                                            <AuthTextField
                                                id="professorCode"
                                                label="Professor code (optional)"
                                                required={false}
                                                error={fieldErrors.professorCode}
                                                hint="Your school gives you this code. You can also add it later in Settings."
                                                value={professorCode}
                                                autoComplete="off"
                                                autoCapitalize="none"
                                                spellCheck={false}
                                                onChange={(event) => {
                                                    setProfessorCode(event.target.value);
                                                    clearFieldError("professorCode");
                                                }}
                                            />
                                        )}
                                        {isRegister && !errorMessage && (
                                            <PasswordRequirements
                                                password={password}
                                                showMissing={showPasswordHints}
                                            />
                                        )}
                                        {isRegister && (
                                            <div className="my-4">
                                                <ConsentFields
                                                    values={consent}
                                                    onChange={changeConsent}
                                                    errors={fieldErrors}
                                                    isStudent={registrationRole === "student"}
                                                    canSendEmails={canAskParent}
                                                />
                                            </div>
                                        )}
                                        {errorMessage && (
                                            <Alert variant="destructive" className="mb-2.5">
                                                <AlertDescription className="text-destructive">
                                                    {errorMessage}
                                                </AlertDescription>
                                            </Alert>
                                        )}
                                        <Button
                                            type="submit"
                                            size="lg"
                                            className="w-full"
                                            disabled={pending}
                                        >
                                            {pending && (
                                                <Spinner
                                                    data-icon="inline-start"
                                                    aria-hidden="true"
                                                />
                                            )}
                                            {pending
                                                ? isRegister
                                                    ? "Creating account…"
                                                    : "Logging in…"
                                                : isRegister
                                                  ? "Create account"
                                                  : "Log In"}
                                        </Button>
                                        <ServerStartingNotice
                                            show={isSlow}
                                            className="m-0 mt-2 text-center"
                                        />
                                    </form>
                                )}
                                <p
                                    className={cn(
                                        "m-0 text-center type-small text-muted-foreground",
                                        isRegister ? "mt-2" : "mt-3",
                                    )}
                                >
                                    {isRegister
                                        ? "Already have an account? "
                                        : "New to CompUGrade? "}
                                    <Button
                                        variant="link"
                                        className="relative h-auto p-0 type-small font-normal tap:after:absolute tap:after:-inset-x-1 tap:after:-inset-y-3"
                                        onClick={() =>
                                            changeAuthMode(isRegister ? "login" : "register")
                                        }
                                    >
                                        {isRegister ? "Log in" : "Create an account"}
                                    </Button>
                                </p>
                                {!isRegister && (
                                    <p className="m-0 mt-3.5 border-t border-border pt-2.5 text-center type-small text-muted-foreground">
                                        Demo student: ysa@student.edu
                                        <span className="block text-primary">
                                            Password:{" "}
                                            <strong className="font-normal">password123</strong>
                                        </span>
                                    </p>
                                )}
                            </>
                        )}
                    </TabsContent>
                </Tabs>
                <small className="mt-auto flex flex-wrap items-center justify-center gap-x-2 self-center type-small text-muted-foreground lg:mt-0">
                    <Link to="/changelog" className="inline-flex items-center tap:min-h-11">
                        What's new
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link to="/privacy" className="inline-flex items-center tap:min-h-11">
                        Privacy Notice
                    </Link>
                    <span aria-hidden="true" className="max-sm:hidden">
                        ·
                    </span>
                    <span className="max-sm:basis-full max-sm:text-center">© 2026 CompUGrade</span>
                </small>
            </section>
        </main>
    );
}
